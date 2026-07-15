import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';

const MUNICIPALITIES = [
  "ALBURQUERQUE", "ALICIA", "ANDA", "BACLAYON", "BATUAN", "BIEN UNIDO", "BILAR", 
  "CANDIJAY", "DAUIS", "DIMIAO", "DUERO", "GARCIA HERNANDEZ", "GUINDULMAN", "JAGNA", 
  "LILA", "LOAY", "LOBOC", "MABINI", "PANGLAO", "PILAR", "PRES. CARLOS P. GARCIA", 
  "SAN MIGUEL", "SIERRA BULLONES", "UBAY", "VALENCIA"
];

export default function EditModal({ submission, onClose, onSave }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [position, setPosition] = useState('');
  const [area, setArea] = useState('');
  const [score, setScore] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (submission) {
      setFullName(submission.fullName);
      setEmail(submission.email || '');
      setPosition(submission.position);
      setArea(submission.area);
      setScore(submission.score);
      setErrors({});
    } else {
      setFullName('');
      setEmail('');
      setPosition('');
      setArea('');
      setScore('');
      setErrors({});
    }
  }, [submission]);

  const validate = () => {
    const newErrors = {};
    if (!fullName.trim()) newErrors.fullName = 'Full Name is required';
    
    // Gmail validation
    const emailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;
    if (!email) {
      newErrors.email = 'Gmail address is required';
    } else if (!emailRegex.test(email)) {
      newErrors.email = 'Must be a valid @gmail.com address';
    }

    if (!position) newErrors.position = 'Position is required';
    if (!area) newErrors.area = 'Area of assignment is required';
    
    // IPCR Score Validation
    const scoreRegex = /^[1-5]\.\d{5}$/;
    if (!score) {
      newErrors.score = 'IPCR rating is required';
    } else if (!scoreRegex.test(score)) {
      newErrors.score = 'Must be between 1.00000 and 5.00000 with exactly 5 decimal places';
    } else {
      const num = parseFloat(score);
      if (num < 1.0 || num > 5.0) {
        newErrors.score = 'Score must be between 1.00000 and 5.00000';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    
    onSave({
      ...submission,
      fullName,
      email,
      position,
      area,
      score: parseFloat(score).toFixed(5)
    });
  };

  return (
    <div className="modal-backdrop">
      <div 
        style={{
          backgroundColor: '#ffffff',
          width: '90%',
          maxWidth: '500px',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-lg)',
          overflow: 'hidden',
          animation: 'slideUp 0.2s ease-out'
        }}
      >
        {/* Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: 'var(--primary-color)',
          color: '#ffffff'
        }}>
          <h3 style={{ fontFamily: 'Playfair Display', fontSize: '1.2rem', fontWeight: '700' }}>Edit Worker IPCR Record</h3>
          <button 
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255,255,255,0.7)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem' }}>
          {/* Full Name */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label className="form-label">Full Name</label>
            <input 
              type="text" 
              className="form-input" 
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              style={errors.fullName ? { borderColor: 'var(--error-color)' } : {}}
            />
            {errors.fullName && (
              <span style={{ color: 'var(--error-color)', fontSize: '0.75rem', marginTop: '0.25rem', display: 'block' }}>
                {errors.fullName}
              </span>
            )}
          </div>

          {/* Gmail Address */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label className="form-label">Gmail Address</label>
            <input 
              type="email" 
              className="form-input" 
              value={email}
              placeholder="username@gmail.com"
              onChange={(e) => setEmail(e.target.value)}
              style={errors.email ? { borderColor: 'var(--error-color)' } : {}}
            />
            {errors.email && (
              <span style={{ color: 'var(--error-color)', fontSize: '0.75rem', marginTop: '0.25rem', display: 'block' }}>
                {errors.email}
              </span>
            )}
          </div>

          {/* Position */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label className="form-label">Position</label>
            <select 
              className="form-input"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              style={errors.position ? { borderColor: 'var(--error-color)' } : {}}
            >
              <option value="" disabled>-- Select Position --</option>
              <option value="ML">ML (Municipal Link)</option>
              <option value="SWA">SWA (Social Welfare Assistant)</option>
              <option value="MRB">MRB (Municipal Roving Bookkeeper)</option>
            </select>
            {errors.position && (
              <span style={{ color: 'var(--error-color)', fontSize: '0.75rem', marginTop: '0.25rem', display: 'block' }}>
                {errors.position}
              </span>
            )}
          </div>

          {/* Area of Assignment */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label className="form-label">Area of Assignment</label>
            <select 
              className="form-input"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              style={errors.area ? { borderColor: 'var(--error-color)' } : {}}
            >
              <option value="" disabled>-- Select Municipality --</option>
              {MUNICIPALITIES.map(muni => (
                <option key={muni} value={muni}>{muni}</option>
              ))}
            </select>
            {errors.area && (
              <span style={{ color: 'var(--error-color)', fontSize: '0.75rem', marginTop: '0.25rem', display: 'block' }}>
                {errors.area}
              </span>
            )}
          </div>

          {/* IPCR Score */}
          <div style={{ marginBottom: '1.75rem' }}>
            <label className="form-label">IPCR Score Rating</label>
            <input 
              type="text" 
              className="form-input" 
              value={score}
              placeholder="e.g. 4.25430"
              onChange={(e) => setScore(e.target.value)}
              style={errors.score ? { borderColor: 'var(--error-color)' } : {}}
            />
            {errors.score && (
              <span style={{ color: 'var(--error-color)', fontSize: '0.75rem', marginTop: '0.25rem', display: 'block' }}>
                {errors.score}
              </span>
            )}
          </div>

          {/* Action Buttons */}
          <div style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
            paddingTop: '1rem',
            borderTop: '1px solid var(--border-color)'
          }}>
            <button 
              type="button" 
              onClick={onClose}
              style={{
                padding: '0.5rem 1.25rem',
                border: '1px solid var(--border-color)',
                backgroundColor: '#ffffff',
                color: 'var(--text-main)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.85rem',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'var(--transition)'
              }}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              style={{
                padding: '0.5rem 1.25rem',
                border: 'none',
                backgroundColor: 'var(--primary-color)',
                color: '#ffffff',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.85rem',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'var(--transition)'
              }}
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
