const express = require('express');
const router = express.Router();
const db = require('../db');
const { protect } = require('../middlewares/auth');
const { ObjectId } = require('bson');
const { addToSyncQueue } = require('../utils/syncQueue');
const { flushQueue } = require('./sync');

// Get all appointments
router.get('/', protect, (req, res) => {
  try {
    const appointmentsRaw = db.prepare(`
      SELECT appointments.*, patients.first_name, patients.last_name, doctors.name as doctor_name 
      FROM appointments 
      LEFT JOIN patients ON appointments.patient_id = patients.id 
      LEFT JOIN doctors ON appointments.doctor_id = doctors.id 
      ORDER BY appointment_date DESC
    `).all();
    
    const appointments = appointmentsRaw.map(a => ({
      _id: a.id,
      patientId: { _id: a.patient_id, firstName: a.first_name || 'Unknown', lastName: a.last_name || '' },
      doctorId: { _id: a.doctor_id, name: a.doctor_name || 'Unassigned' },
      appointmentDate: a.appointment_date,
      appointmentTime: a.appointment_time,
      status: a.status,
      reason: a.reason
    }));
    
    res.json({ success: true, data: { appointments } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create appointment
router.post('/', protect, (req, res) => {
  const { patientId, doctorId, appointmentDate, appointmentTime, status, reason } = req.body;
  try {
    const doctor = db.prepare('SELECT * FROM doctors WHERE id = ?').get(doctorId);
    if (!doctor || !doctor.is_active) {
      return res.status(400).json({ success: false, message: 'Selected doctor is not available or inactive.' });
    }

    const dateObj = new Date(appointmentDate);
    const dayOfWeek = dateObj.toLocaleDateString('en-US', { weekday: 'long' });
    
    if (doctor.avail_working_days) {
      const workingDays = JSON.parse(doctor.avail_working_days);
      if (workingDays.length > 0 && !workingDays.includes(dayOfWeek)) {
        return res.status(400).json({ success: false, message: `Doctor does not work on ${dayOfWeek}s.` });
      }
    }
    
    if (doctor.avail_start_time && doctor.avail_end_time) {
      if (appointmentTime < doctor.avail_start_time || appointmentTime > doctor.avail_end_time) {
        return res.status(400).json({ success: false, message: `Appointment time is outside the doctor's working hours (${doctor.avail_start_time} - ${doctor.avail_end_time}).` });
      }
    }

    // Check for double booking
    const existing = db.prepare(`
      SELECT id FROM appointments 
      WHERE doctor_id = ? 
      AND date(appointment_date) = date(?) 
      AND appointment_time = ? 
      AND status != 'cancelled'
    `).get(doctorId, appointmentDate, appointmentTime);

    if (existing) {
      return res.status(400).json({ success: false, message: 'The doctor is already booked for this time slot.' });
    }

    const id = new ObjectId().toString();
    const stmt = db.prepare('INSERT INTO appointments (id, patient_id, doctor_id, appointment_date, appointment_time, status, reason, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    stmt.run(id, patientId, doctorId, appointmentDate, appointmentTime || '09:00', status || 'scheduled', reason || '', req.user.id);
    
    // Add to sync queue
    addToSyncQueue('POST', '/appointments', { _id: id, ...req.body }, req.user.id);

    if (req.app.get('io')) req.app.get('io').emit('local_data_changed');
    flushQueue().catch(console.error);

    res.status(201).json({ 
      success: true, 
      data: { appointment: { _id: id, ...req.body } } 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update appointment status
router.put('/:id', protect, (req, res) => {
  const { status } = req.body;
  const { id } = req.params;
  try {
    const stmt = db.prepare('UPDATE appointments SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
    const info = stmt.run(status, id);
    if (info.changes === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }
    
    // Add to sync queue
    addToSyncQueue('PUT', `/appointments/${id}`, { status }, req.user.id);

    res.json({ success: true, data: { appointment: { _id: id, status } } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete an appointment
router.delete('/:id', protect, (req, res) => {
  const { id } = req.params;
  try {
    const info = db.prepare('DELETE FROM appointments WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }
    
    // Add to sync queue
    addToSyncQueue('DELETE', `/appointments/${id}`, {}, req.user.id);

    if (req.app.get('io')) req.app.get('io').emit('local_data_changed');
    flushQueue().catch(console.error);

    res.status(200).json({ success: true, data: null });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
