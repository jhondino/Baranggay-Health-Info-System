/* ══════════════════════════════════════════════
   BPHIS · server.js
   Node.js + Express + MySQL Backend
   Run: node server.js
══════════════════════════════════════════════ */

const express = require('express');
const mysql   = require('mysql2/promise');
const cors    = require('cors');
const path    = require('path');

const app  = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// Serve your frontend files (index.html, app.js, style.css) from this folder
app.use(express.static(path.join(__dirname, 'public')));

/* ── MySQL Connection Pool ── */
const pool = mysql.createPool({
  host:     'localhost',
  user:     'root',         // ← change to your MySQL username
  password: '',             // ← change to your MySQL password
  database: 'bphis_db',
  waitForConnections: true,
  connectionLimit: 10,
});

/* ══════════════════════════════
   AUTH
══════════════════════════════ */

// POST /api/login
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE username = ? AND password = ?',
      [username, password]
    );
    if (rows.length === 0) return res.status(401).json({ error: 'Invalid credentials' });
    const user = rows[0];
    delete user.password; // don't send password back
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ══════════════════════════════
   USERS / ACCOUNTS
══════════════════════════════ */

// GET /api/users  — all non-admin accounts
app.get('/api/users', async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, username, name, role, created_at FROM users WHERE role != 'admin'"
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/users  — create nurse or patient account
app.post('/api/users', async (req, res) => {
  const { username, password, name, role } = req.body;
  if (!username || !password || !name || !role) return res.status(400).json({ error: 'All fields required' });
  if (role === 'admin') return res.status(403).json({ error: 'Cannot create admin accounts' });
  try {
    // Check duplicate username
    const [exists] = await pool.query('SELECT id FROM users WHERE username = ?', [username]);
    if (exists.length > 0) return res.status(409).json({ error: 'Username already taken' });

    const [result] = await pool.query(
      'INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)',
      [username, password, name, role]
    );
    const newUserId = result.insertId;

    // If patient account, also create a patient record
    if (role === 'user') {
      await pool.query(
        `INSERT INTO patients (name, age, sex, blood_type, status, address, contact, last_visit, linked_user_id)
         VALUES (?, 0, 'Female', '—', 'Active', '—', '—', CURDATE(), ?)`,
        [name, newUserId]
      );
    }

    res.json({ id: newUserId, message: 'Account created' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/users/:id
app.delete('/api/users/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM users WHERE id = ? AND role != "admin"', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ══════════════════════════════
   PATIENTS
══════════════════════════════ */

// GET /api/patients
app.get('/api/patients', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM patients ORDER BY id');
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/patients/linked/:userId  — for patient login
app.get('/api/patients/linked/:userId', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM patients WHERE linked_user_id = ?', [req.params.userId]
    );
    res.json(rows[0] || null);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/patients
app.post('/api/patients', async (req, res) => {
  const { name, age, sex, blood_type, status, civil_status, address, contact, birthdate } = req.body;
  if (!name || !age) return res.status(400).json({ error: 'Name and age required' });
  try {
    const [result] = await pool.query(
      `INSERT INTO patients (name, age, sex, blood_type, status, civil_status, address, contact, birthdate, last_visit)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURDATE())`,
      [name, age, sex||'Female', blood_type||'—', status||'Active', civil_status||'Single', address||'', contact||'', birthdate||null]
    );
    res.json({ id: result.insertId, message: 'Patient registered' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/patients/:id
app.put('/api/patients/:id', async (req, res) => {
  const { name, age, sex, blood_type, status, civil_status, address, contact, birthdate, notes } = req.body;
  try {
    await pool.query(
      `UPDATE patients SET name=?, age=?, sex=?, blood_type=?, status=?, civil_status=?, address=?, contact=?, birthdate=?, notes=? WHERE id=?`,
      [name, age, sex, blood_type, status, civil_status||'Single', address, contact, birthdate||null, notes||null, req.params.id]
    );
    res.json({ message: 'Patient updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/patients/:id/status  — toggle active/inactive
app.patch('/api/patients/:id/status', async (req, res) => {
  const { status } = req.body;
  try {
    await pool.query('UPDATE patients SET status=? WHERE id=?', [status, req.params.id]);
    res.json({ message: 'Status updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/patients/:id
app.delete('/api/patients/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM patients WHERE id=?', [req.params.id]);
    res.json({ message: 'Patient removed' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ══════════════════════════════
   CONSULTATIONS
══════════════════════════════ */

// GET /api/consultations
app.get('/api/consultations', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM consultations ORDER BY date DESC');
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/consultations/patient/:patientId  — for patient login
app.get('/api/consultations/patient/:patientId', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM consultations WHERE patient_id=? ORDER BY date DESC', [req.params.patientId]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/consultations
app.post('/api/consultations', async (req, res) => {
  const { patient_id, patient_name, date, complaint, diagnosis, treatment, attending_BHW, follow_up, bp, temperature, weight, notes } = req.body;
  if (!complaint || !diagnosis) return res.status(400).json({ error: 'Complaint and diagnosis required' });
  try {
    const [result] = await pool.query(
      `INSERT INTO consultations
       (patient_id, patient_name, date, complaint, diagnosis, treatment, attending_BHW, follow_up, bp, temperature, weight, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [patient_id, patient_name, date, complaint, diagnosis, treatment||'', attending_BHW||'', follow_up||null, bp||'', temperature||'', weight||'', notes||null]
    );
    // Update patient last_visit
    await pool.query('UPDATE patients SET last_visit=? WHERE id=?', [date, patient_id]);
    res.json({ id: result.insertId, message: 'Consultation saved' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/consultations/:id
app.put('/api/consultations/:id', async (req, res) => {
  const { patient_id, patient_name, date, complaint, diagnosis, treatment, attending_BHW, follow_up, bp, temperature, weight, notes } = req.body;
  try {
    await pool.query(
      `UPDATE consultations SET
       patient_id=?, patient_name=?, date=?, complaint=?, diagnosis=?, treatment=?,
       attending_BHW=?, follow_up=?, bp=?, temperature=?, weight=?, notes=?
       WHERE id=?`,
      [patient_id, patient_name, date, complaint, diagnosis, treatment||'', attending_BHW||'', follow_up||null, bp||'', temperature||'', weight||'', notes||null, req.params.id]
    );
    res.json({ message: 'Consultation updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/consultations/:id  — admin only
app.delete('/api/consultations/:id', async (req, res) => {
  // Verify admin role via header sent by client
  const requestingRole = req.headers['x-user-role'] || '';
  if (requestingRole !== 'admin') {
    return res.status(403).json({ error: 'Only administrators can delete consultations.' });
  }
  try {
    await pool.query('DELETE FROM consultations WHERE id=?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ══ Start Server ══ */
app.listen(PORT, () => {
  console.log(`\n✅ BPHIS Server running at http://localhost:${PORT}`);
  console.log(`   Open http://localhost:${PORT} in your browser\n`);
});
