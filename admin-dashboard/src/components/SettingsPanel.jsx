import React, { useState, useEffect } from 'react';
import { Save, AlertTriangle, Eye, EyeOff, ShieldCheck } from 'lucide-react';

export default function SettingsPanel({ onResetDatabase }) {
  const [p12Path, setP12Path] = useState('');
  const [p12Password, setP12Password] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signerName, setSignerName] = useState('');
  const [signerTitle, setSignerTitle] = useState('');
  
  const [savedStatus, setSavedStatus] = useState(false);

  // Load settings on component mount
  useEffect(() => {
    const savedSettings = localStorage.getItem('ipcrf_admin_settings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        setP12Path(parsed.p12Path || '');
        setP12Password(parsed.p12Password || '');
        setSignerName(parsed.signerName || '');
        setSignerTitle(parsed.signerTitle || '');
      } catch (e) {
        console.error('Failed to parse settings', e);
      }
    }
  }, []);

  const handleSave = (e) => {
    e.preventDefault();
    const settings = { p12Path, p12Password, signerName, signerTitle };
    localStorage.setItem('ipcrf_admin_settings', JSON.stringify(settings));
    
    // Dispatch custom event to notify other components (e.g. PDFViewerModal) of settings changes
    window.dispatchEvent(new Event('ipcrf_settings_updated'));
    
    setSavedStatus(true);
    setTimeout(() => setSavedStatus(false), 3000);
  };

  const handleResetDb = () => {
    if (window.confirm('Are you absolutely sure you want to reset the database? All custom submissions will be deleted and default records will be reloaded.')) {
      onResetDatabase();
      alert('System database has been successfully reset to default records.');
    }
  };

  return (
    <div style={{ animation: 'slideUp 0.3s ease-out', maxWidth: '800px', margin: '0 auto' }}>
      
      {/* Configuration Form Card */}
      <div 
        style={{
          backgroundColor: 'var(--card-background)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-lg)',
          border: '1px solid var(--border-color)',
          overflow: 'hidden',
          marginBottom: '2rem'
        }}
      >
        <div style={{
          padding: '1.5rem',
          borderBottom: '1px solid var(--border-color)',
          backgroundColor: 'var(--primary-light)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          color: 'var(--primary-color)'
        }}>
          <ShieldCheck size={24} />
          <div>
            <h3 style={{ fontFamily: 'Playfair Display', fontSize: '1.25rem', fontWeight: '700', margin: 0 }}>
              Digital Signature Configurations
            </h3>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
              Configure security credentials for applying electronic signatures (p12 format)
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} style={{ padding: '2rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
            
            {/* P12 File Location */}
            <div style={{ gridColumn: 'span 2' }}>
              <label className="form-label" htmlFor="p12Path">P12 Certificate Absolute Path</label>
              <input 
                type="text" 
                id="p12Path" 
                className="form-input"
                placeholder="e.g. C:/Users/Admin/Certificates/digital_signature.p12"
                value={p12Path}
                onChange={(e) => setP12Path(e.target.value)}
                required
              />
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.25rem', display: 'block' }}>
                Define the absolute path to your PKCS#12 certificate (.p12 / .pfx) on your server/local machine.
              </span>
            </div>

            {/* P12 Password */}
            <div style={{ gridColumn: 'span 2', position: 'relative' }}>
              <label className="form-label" htmlFor="p12Password">Certificate Password</label>
              <div style={{ position: 'relative' }}>
                <input 
                  type={showPassword ? 'text' : 'password'} 
                  id="p12Password" 
                  className="form-input"
                  placeholder="Enter certificate private key password"
                  value={p12Password}
                  onChange={(e) => setP12Password(e.target.value)}
                  style={{ paddingRight: '2.5rem' }}
                  required
                />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '0.75rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Signer Details */}
            <div>
              <label className="form-label" htmlFor="signerName">Authorized Signer Name</label>
              <input 
                type="text" 
                id="signerName" 
                className="form-input"
                placeholder="e.g. Director Maria C. Santos"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="form-label" htmlFor="signerTitle">Designation / Title</label>
              <input 
                type="text" 
                id="signerTitle" 
                className="form-input"
                placeholder="e.g. Head of Validation, Cluster 1"
                value={signerTitle}
                onChange={(e) => setSignerTitle(e.target.value)}
                required
              />
            </div>

          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
            <div>
              {savedStatus && (
                <span style={{ color: 'var(--success-color)', fontSize: '0.85rem', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  ✓ Configurations saved successfully
                </span>
              )}
            </div>
            
            <button 
              type="submit" 
              style={{
                backgroundColor: 'var(--primary-color)',
                color: '#ffffff',
                border: 'none',
                borderRadius: 'var(--radius-md)',
                padding: '0.65rem 1.5rem',
                fontSize: '0.85rem',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                transition: 'var(--transition)'
              }}
            >
              <Save size={16} />
              Save Settings
            </button>
          </div>
        </form>
      </div>

      {/* Danger Zone */}
      <div 
        style={{
          backgroundColor: 'var(--card-background)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-sm)',
          border: '1px solid #fee2e2',
          overflow: 'hidden'
        }}
      >
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #fee2e2',
          backgroundColor: 'rgba(239, 68, 68, 0.03)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          color: 'var(--error-color)'
        }}>
          <AlertTriangle size={20} />
          <h3 style={{ fontFamily: 'Playfair Display', fontSize: '1.1rem', fontWeight: '700', margin: 0 }}>
            Danger Zone
          </h3>
        </div>

        <div style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
          <div>
            <p style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-main)', margin: '0 0 0.25rem 0' }}>
              Reset System Database
            </p>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
              This will clear all current review submissions, delete any manual modifications, and restore original high-fidelity sample records.
            </p>
          </div>
          
          <button 
            type="button" 
            onClick={handleResetDb}
            style={{
              backgroundColor: '#ffffff',
              border: '1.5px solid var(--error-color)',
              color: 'var(--error-color)',
              borderRadius: 'var(--radius-md)',
              padding: '0.5rem 1.25rem',
              fontSize: '0.85rem',
              fontWeight: '600',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'var(--transition)'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--error-color)';
              e.currentTarget.style.color = '#ffffff';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.backgroundColor = '#ffffff';
              e.currentTarget.style.color = 'var(--error-color)';
            }}
          >
            Reset Database
          </button>
        </div>
      </div>

    </div>
  );
}
