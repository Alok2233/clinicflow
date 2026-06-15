const express = require('express');
const router = express.Router();
const db = require('../db');
const { protect } = require('../middlewares/auth');
const { ObjectId } = require('bson');
const { addToSyncQueue } = require('../utils/syncQueue');
const { flushQueue } = require('./sync');

// Get all patients
router.get('/', protect, (req, res) => {
  try {
    const patientsRaw = db.prepare('SELECT * FROM patients WHERE is_deleted = 0 ORDER BY created_at DESC').all();
    const patients = patientsRaw.map(p => ({
      _id: p.id,
      patientId: p.patient_code,
      firstName: p.first_name,
      lastName: p.last_name,
      phone: p.phone,
      email: p.email,
      gender: p.gender,
      dateOfBirth: p.date_of_birth,
      bloodGroup: p.blood_group
    }));
    res.json({ success: true, data: { patients } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create a new patient
router.post('/', protect, (req, res) => {
  const { firstName, lastName, phone, email, dateOfBirth, gender, bloodGroup } = req.body;
  try {
    const id = new ObjectId().toString();
    const patientCode = `PAT-${Math.floor(Math.random() * 10000)}`;
    
    const stmt = db.prepare('INSERT INTO patients (id, patient_code, first_name, last_name, phone, email, date_of_birth, gender, blood_group, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    stmt.run(id, patientCode, firstName, lastName, phone, email, dateOfBirth, gender, bloodGroup || '', req.user.id);
    
    // Add to sync queue
    addToSyncQueue('POST', '/patients', { _id: id, patientId: patientCode, ...req.body }, req.user.id);
    
    if (req.app.get('io')) req.app.get('io').emit('local_data_changed');
    flushQueue().catch(console.error);

    res.status(201).json({ 
      success: true, 
      data: { patient: { _id: id, patientId: patientCode, firstName, lastName, phone, email, dateOfBirth, gender } } 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete a patient
router.delete('/:id', protect, (req, res) => {
  const { id } = req.params;
  try {
    // Cascade delete appointments first to satisfy foreign key constraints
    db.prepare('DELETE FROM appointments WHERE patient_id = ?').run(id);
    
    const info = db.prepare('DELETE FROM patients WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }
    
    // Add to sync queue
    addToSyncQueue('DELETE', `/patients/${id}`, {}, req.user.id);

    if (req.app.get('io')) req.app.get('io').emit('local_data_changed');
    flushQueue().catch(console.error);

    res.status(200).json({ success: true, data: null });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
