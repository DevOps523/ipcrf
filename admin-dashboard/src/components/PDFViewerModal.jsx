import React, { useState, useEffect } from 'react';
import { X, Check, FileCheck, ShieldAlert, Award, FileWarning } from 'lucide-react';

export default function PDFViewerModal({ submission, onClose, onApprove, onReject }) {
  const [settings, setSettings] = useState(null);
  const [isSigned, setIsSigned] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedSubject, setCopiedSubject] = useState(false);
  const [copiedBody, setCopiedBody] = useState(false);

  // Load digital signature settings from local storage
  const loadSettings = () => {
    const saved = localStorage.getItem('ipcrf_admin_settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.p12Path && parsed.p12Password && parsed.signerName) {
          setSettings(parsed);
          setErrorMessage('');
          return parsed;
        }
      } catch (e) {
        console.error('Failed to parse settings', e);
      }
    }
    setSettings(null);
    return null;
  };

  useEffect(() => {
    loadSettings();
    setIsSigned(submission?.status === 'Approved');
    setRejectionReason(submission?.rejectionReason || '');
    setShowRejectForm(false);
    
    // Add event listener to refresh settings if edited in settings panel
    const handleSettingsUpdate = () => loadSettings();
    window.addEventListener('ipcrf_settings_updated', handleSettingsUpdate);
    return () => window.removeEventListener('ipcrf_settings_updated', handleSettingsUpdate);
  }, [submission]);

  if (!submission) return null;

  const handleSign = () => {
    const activeSettings = loadSettings();
    if (!activeSettings) {
      setErrorMessage('Missing signing configurations. Please define the .p12 certificate file path and password in the settings tab first.');
      return;
    }
    
    setIsSigned(true);
    setErrorMessage('');
    onApprove(submission.id, activeSettings);
  };

  const handleRejectSubmit = (e) => {
    e.preventDefault();
    if (!rejectionReason.trim()) {
      alert('Please enter a reason for rejecting the submission.');
      return;
    }
    onReject(submission.id, rejectionReason);
    onClose();
  };

  // Helper to map position codes to full descriptions
  const getFullPosition = (pos) => {
    switch(pos) {
      case 'ML': return 'Municipal Link (ML)';
      case 'SWA': return 'Social Welfare Assistant (SWA)';
      case 'MRB': return 'Municipal Roving Bookkeeper (MRB)';
      default: return pos;
    }
  };

  // Mock individual scoring details based on final score
  const finalScore = parseFloat(submission.score);
  const strategicRating = (finalScore * 0.6).toFixed(5);
  const coreRating = (finalScore * 0.3).toFixed(5);
  const supportRating = (finalScore * 0.1).toFixed(5);

  const adjectivalRating = finalScore >= 4.5 ? 'Outstanding (O)' : 
                           finalScore >= 3.5 ? 'Very Satisfactory (VS)' : 
                           finalScore >= 2.5 ? 'Satisfactory (S)' : 'Unsatisfactory (US)';

  const getEmailTemplate = () => {
    const isApproved = isSigned || submission.status === 'Approved';
    
    if (isApproved) {
      return {
        subject: `Bohol IPCRF Validation - Approved: ${submission.trackingId}`,
        body: `Dear ${submission.fullName},

We are pleased to inform you that your IPCRF submission (ID: ${submission.trackingId}) with a score of ${submission.score} (${adjectivalRating}) has been officially approved and digitally signed.

Best regards,
Bohol Field Office - Cluster 1 Admin`
      };
    } else if (submission.status === 'Rejected' || showRejectForm) {
      return {
        subject: `Bohol IPCRF Validation - Rejected: ${submission.trackingId}`,
        body: `Dear ${submission.fullName},

We regret to inform you that your IPCRF submission (ID: ${submission.trackingId}) has been rejected for the following reason:

"${submission.rejectionReason || rejectionReason || 'Information incomplete'}"

Please log in to the worker portal, fix the issues, and resubmit your form.

Best regards,
Bohol Field Office - Cluster 1 Admin`
      };
    } else {
      // Pending review / Draft
      return {
        subject: `Bohol IPCRF Validation - Action Required: ${submission.trackingId}`,
        body: `Dear ${submission.fullName},

This is a draft preview of your validation email template. Once processed by our reviewers, you will receive an official notification.

Current Status: PENDING VERIFICATION

Best regards,
Bohol Field Office - Cluster 1 Admin`
      };
    }
  };

  const emailTemplate = getEmailTemplate();

  const copyToClipboard = (text, type) => {
    navigator.clipboard.writeText(text);
    if (type === 'subject') {
      setCopiedSubject(true);
      setTimeout(() => setCopiedSubject(false), 2000);
    } else {
      setCopiedBody(true);
      setTimeout(() => setCopiedBody(false), 2000);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="pdf-modal-container">
        {/* Header */}
        <div style={{
          padding: '1rem 1.5rem',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: 'var(--primary-color)',
          color: '#ffffff',
          flexShrink: 0
        }}>
          <div>
            <h3 style={{ fontFamily: 'Playfair Display', fontSize: '1.25rem', fontWeight: '700', margin: 0 }}>
              Review IPCRF Rating Document
            </h3>
            <p style={{ fontSize: '0.7rem', color: 'var(--secondary-color)', margin: 0 }}>
              ID: {submission.trackingId} | Submitted by: {submission.fullName}
            </p>
          </div>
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
            <X size={22} />
          </button>
        </div>

        {/* Info Notification Bar */}
        {errorMessage && (
          <div style={{
            backgroundColor: 'var(--error-light)',
            color: 'var(--error-color)',
            borderBottom: '1px solid rgba(239, 68, 68, 0.15)',
            padding: '0.75rem 1.5rem',
            fontSize: '0.8rem',
            fontWeight: '600',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            flexShrink: 0
          }}>
            <ShieldAlert size={16} />
            {errorMessage}
          </div>
        )}

        {/* Main Body Grid */}
        <div className="pdf-modal-body">
          
          {/* Scrollable Document Container */}
          <div className="pdf-document-scroll">
            {/* The Simulated PDF A4 Sheet */}
            <div className="pdf-a4-sheet">
              {/* Official Seal Watermark */}
              <div 
                className="pdf-watermark"
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  opacity: 0.03,
                  pointerEvents: 'none',
                  width: '380px',
                  height: '380px',
                  border: '8px solid var(--primary-color)',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '4rem',
                  fontWeight: '700',
                  color: 'var(--primary-color)'
                }}
              >
                OFFICIAL SEAL
              </div>

              {/* Document Header */}
              <div style={{ textAlign: 'center', marginBottom: '1.75rem', borderBottom: '2px solid #000000', paddingBottom: '1rem' }}>
                <p style={{ fontWeight: '700', textTransform: 'uppercase', fontSize: '0.9rem', letterSpacing: '0.05em' }}>Republic of the Philippines</p>
                <p style={{ fontSize: '0.8rem', textTransform: 'uppercase', marginTop: '0.15rem' }}>DEPARTMENT OF SOCIAL WELFARE AND DEVELOPMENT</p>
                <p style={{ fontWeight: '600', fontSize: '0.8rem', marginTop: '0.15rem' }}>BOHOL FIELD CLUSTER 1, PROVINCE OF BOHOL</p>
                <h4 style={{ 
                  fontFamily: 'Georgia, serif', 
                  fontSize: '1.25rem', 
                  fontWeight: '700', 
                  marginTop: '1rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.02em'
                }}>
                  Individual Commitment and Review Form (IPCRF)
                </h4>
              </div>

              {/* Employee & Reviewer Info */}
              <div className="pdf-info-grid">
                <div className="pdf-info-col">
                  <p><strong>NAME OF EMPLOYEE:</strong></p>
                  <p style={{ fontSize: '0.9rem', fontWeight: '600', marginTop: '0.2rem', color: 'var(--primary-color)' }}>{submission.fullName}</p>
                  <p style={{ marginTop: '0.65rem' }}><strong>POSITION:</strong></p>
                  <p style={{ fontSize: '0.9rem', fontWeight: '600', marginTop: '0.2rem' }}>{getFullPosition(submission.position)}</p>
                </div>
                <div className="pdf-info-col">
                  <p><strong>AREA OF ASSIGNMENT:</strong></p>
                  <p style={{ fontSize: '0.9rem', fontWeight: '600', marginTop: '0.2rem' }}>{submission.area}, BOHOL</p>
                  <p style={{ marginTop: '0.65rem' }}><strong>RATING PERIOD:</strong></p>
                  <p style={{ fontSize: '0.9rem', fontWeight: '600', marginTop: '0.2rem' }}>January - June 2026</p>
                </div>
                <div className="pdf-info-col">
                  <p><strong>OFFICE/DIVISION:</strong></p>
                  <p style={{ fontSize: '0.9rem', fontWeight: '600', marginTop: '0.2rem' }}>Pantawid Pamilyang Pilipino Program</p>
                  <p style={{ marginTop: '0.65rem' }}><strong>STATUS:</strong></p>
                  <p style={{ fontSize: '0.9rem', fontWeight: '600', marginTop: '0.2rem' }}>Permanent / Co-terminous</p>
                </div>
              </div>

              {/* Ratings Table Section */}
              <p style={{ fontWeight: '700', marginBottom: '0.35rem', textTransform: 'uppercase', fontSize: '0.85rem' }}>SUMMARY OF RATINGS</p>
              <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000000', marginBottom: '1.5rem', textAlign: 'center', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #000000', fontWeight: '700' }}>
                    <th style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem', textAlign: 'left', width: '60%' }}>Major Final Outputs (MFOs) / Key Result Areas</th>
                    <th style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem', width: '15%' }}>Relative Weight</th>
                    <th style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem', width: '12%' }}>Score</th>
                    <th style={{ padding: '0.6rem 0.75rem', width: '13%' }}>Weighted Rating</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem', textAlign: 'left' }}>
                      <strong>1. Strategic Priorities</strong>
                      <p style={{ fontSize: '0.75rem', color: '#475569', margin: '0.2rem 0 0 0' }}>Implementation of community-driven development targets, case management, and conditional cash transfers.</p>
                    </td>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem' }}>60%</td>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem', fontFamily: 'monospace', fontWeight: '600' }}>{submission.score}</td>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem', fontFamily: 'monospace', fontWeight: '600' }}>{strategicRating}</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem', textAlign: 'left' }}>
                      <strong>2. Core Functions</strong>
                      <p style={{ fontSize: '0.75rem', color: '#475569', margin: '0.2rem 0 0 0' }}>Municipal compliance verifications, data cleanup, and family development session monitoring.</p>
                    </td>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem' }}>30%</td>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem', fontFamily: 'monospace', fontWeight: '600' }}>{submission.score}</td>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem', fontFamily: 'monospace', fontWeight: '600' }}>{coreRating}</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid #000000' }}>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem', textAlign: 'left' }}>
                      <strong>3. Support Functions</strong>
                      <p style={{ fontSize: '0.75rem', color: '#475569', margin: '0.2rem 0 0 0' }}>Submission of logs, administrative reports, and attendance at regional cluster learning networks.</p>
                    </td>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem' }}>10%</td>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem', fontFamily: 'monospace', fontWeight: '600' }}>{submission.score}</td>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.6rem 0.75rem', fontFamily: 'monospace', fontWeight: '600' }}>{supportRating}</td>
                  </tr>
                  <tr style={{ borderTop: '2px solid #000000', fontWeight: '700', backgroundColor: '#f8fafc', fontSize: '0.9rem' }}>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.65rem 0.75rem', textAlign: 'left' }}>FINAL RATING</td>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.65rem 0.75rem' }}>100%</td>
                    <td style={{ borderRight: '1px solid #000000', padding: '0.65rem 0.75rem' }}>--</td>
                    <td style={{ padding: '0.65rem 0.75rem', fontFamily: 'monospace', fontSize: '0.95rem', color: 'var(--primary-color)', fontWeight: '700' }}>{submission.score}</td>
                  </tr>
                </tbody>
              </table>

              {/* Adjectival Rating Grid */}
              <div style={{ display: 'flex', border: '1px solid #000000', padding: '0.75rem 1rem', marginBottom: '2rem', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem' }}>
                <div>
                  <strong>ADJECTIVAL RATING:</strong>{' '}
                  <span style={{ fontWeight: '700', textTransform: 'uppercase', fontSize: '0.95rem', color: 'var(--primary-color)' }}>
                    {finalScore >= 4.5 ? 'Outstanding (O)' : 
                     finalScore >= 3.5 ? 'Very Satisfactory (VS)' : 
                     finalScore >= 2.5 ? 'Satisfactory (S)' : 'Unsatisfactory (US)'}
                  </span>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#475569' }}>
                  *O (4.50000-5.00000) | VS (3.50000-4.49999) | S (2.50000-3.49999)
                </div>
              </div>

              {/* Signatures Panel */}
              <div className="pdf-signatures-grid">
                {/* Employee block */}
                <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                  <p style={{ textDecoration: 'underline', fontWeight: '600', textTransform: 'uppercase', fontSize: '0.95rem' }}>{submission.fullName}</p>
                  <p style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.2rem' }}>Ratee (Employee)</p>
                  <p style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.1rem' }}>Date: {new Date(submission.date).toLocaleDateString()}</p>
                </div>
                
                {/* Approver block */}
                <div style={{ 
                  textAlign: 'center', 
                  padding: '0.65rem 0.5rem', 
                  border: '1.5px dashed var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  position: 'relative',
                  minHeight: '100px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: '#fafbfc'
                }}>
                  {isSigned ? (
                    // Digital Signature Stamp
                    <div style={{
                      backgroundColor: 'rgba(207, 160, 84, 0.05)',
                      border: '2px solid var(--secondary-color)',
                      borderRadius: 'var(--radius-md)',
                      padding: '0.5rem 0.85rem',
                      width: '95%',
                      textAlign: 'left',
                      boxShadow: 'var(--shadow-sm)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      color: 'var(--primary-color)'
                    }}>
                      <Award size={24} style={{ color: 'var(--secondary-color)', flexShrink: 0 }} />
                      <div style={{ fontSize: '0.7rem', lineHeight: 1.35 }}>
                        <div style={{ fontWeight: '700', textTransform: 'uppercase', color: 'var(--secondary-color)', fontSize: '0.75rem' }}>
                          ✓ DIGITALLY SECURED & SIGNED
                        </div>
                        <div style={{ marginTop: '0.15rem' }}><strong>Signer:</strong> {settings?.signerName || 'Administrative Approver'}</div>
                        <div><strong>Title:</strong> {settings?.signerTitle || 'Cluster 1 Validator'}</div>
                        <div><strong>Date:</strong> {new Date().toISOString().slice(0, 19).replace('T', ' ')}</div>
                        <div style={{ fontStyle: 'italic', fontSize: '0.6rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '0.1rem' }}>
                          <strong>Cert Path:</strong> {settings?.p12Path || 'Internal Key'}
                        </div>
                      </div>
                    </div>
                  ) : (
                    // Unsigned placeholder
                    <>
                      <p style={{ color: 'var(--text-muted)', fontWeight: '600', fontStyle: 'italic', fontSize: '0.85rem' }}>
                        Waiting for Signature
                      </p>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                        Use side controls to sign or reject
                      </p>
                    </>
                  )}
                </div>
              </div>

            </div>
          </div>

          {/* Action sidebar */}
          <div className="pdf-sidebar">
            <h4 style={{ fontSize: '0.8rem', fontWeight: '600', textTransform: 'uppercase', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', color: 'var(--primary-color)' }}>
              Review Actions
            </h4>

            {/* If already signed */}
            {isSigned ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{
                  backgroundColor: 'var(--success-light)',
                  border: '1px solid rgba(16, 185, 129, 0.2)',
                  borderRadius: 'var(--radius-md)',
                  padding: '1rem',
                  textAlign: 'center',
                  color: 'var(--success-color)'
                }}>
                  <FileCheck size={32} style={{ margin: '0 auto 0.5rem auto' }} />
                  <p style={{ fontSize: '0.9rem', fontWeight: '700' }}>Document Digitally Signed</p>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                    The IPCR Rating has been approved and visually signed.
                  </p>
                </div>
                
                <button 
                  onClick={onClose}
                  style={{
                    backgroundColor: 'var(--primary-color)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 'var(--radius-md)',
                    padding: '0.75rem 1rem',
                    fontWeight: '600',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    transition: 'var(--transition)'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'var(--primary-hover)'}
                  onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'var(--primary-color)'}
                >
                  <Check size={16} />
                  Save & Close IPCR
                </button>
              </div>
            ) : (
              // Actions if pending signature
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                
                {/* Approve Button */}
                <button 
                  onClick={handleSign}
                  style={{
                    backgroundColor: 'var(--success-color)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 'var(--radius-md)',
                    padding: '0.75rem 1rem',
                    fontWeight: '600',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    transition: 'var(--transition)'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#059669'}
                  onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'var(--success-color)'}
                >
                  <Check size={16} />
                  Add Digital Signature
                </button>

                {/* Reject Toggle */}
                {!showRejectForm && (
                  <button 
                    onClick={() => setShowRejectForm(true)}
                    style={{
                      backgroundColor: 'rgba(239, 68, 68, 0.05)',
                      border: '1.5px solid var(--error-color)',
                      color: 'var(--error-color)',
                      borderRadius: 'var(--radius-md)',
                      padding: '0.65rem 1rem',
                      fontWeight: '600',
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      transition: 'var(--transition)'
                    }}
                    onMouseOver={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--error-color)';
                      e.currentTarget.style.color = '#ffffff';
                    }}
                    onMouseOut={(e) => {
                      e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.05)';
                      e.currentTarget.style.color = 'var(--error-color)';
                    }}
                  >
                    Reject Submission
                  </button>
                )}

                {/* Reject Form */}
                {showRejectForm && (
                  <form onSubmit={handleRejectSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', animation: 'fadeIn 0.2s ease' }}>
                    <div>
                      <label className="form-label" style={{ color: 'var(--error-color)' }}>Reason for Rejection</label>
                      <textarea 
                        className="form-input"
                        rows="4"
                        placeholder="Define the issues (e.g. invalid computations, wrong attachment, signature missing)"
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        style={{ resize: 'none', fontSize: '0.8rem', padding: '0.5rem', fontFamily: 'inherit' }}
                        required
                      />
                    </div>
                    
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button 
                        type="button" 
                        onClick={() => setShowRejectForm(false)}
                        style={{
                          flex: 1,
                          backgroundColor: '#f1f5f9',
                          border: 'none',
                          borderRadius: 'var(--radius-md)',
                          padding: '0.5rem',
                          fontSize: '0.75rem',
                          fontWeight: '600',
                          cursor: 'pointer'
                        }}
                      >
                        Cancel
                      </button>
                      <button 
                        type="submit"
                        style={{
                          flex: 2,
                          backgroundColor: 'var(--error-color)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: 'var(--radius-md)',
                          padding: '0.5rem',
                          fontSize: '0.75rem',
                          fontWeight: '600',
                          cursor: 'pointer'
                        }}
                      >
                        Confirm Reject
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Email Notification Template Preview */}
            <div style={{
              backgroundColor: '#f8fafc',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
              fontSize: '0.85rem',
              marginBottom: '1rem'
            }}>
              <h5 style={{ fontWeight: '700', color: 'var(--primary-color)', margin: 0, textTransform: 'uppercase', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.25rem' }}>
                ✉ Email Notification Template
              </h5>
              
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.15rem' }}>
                  <span style={{ fontWeight: '600', color: '#000000' }}>To (Gmail):</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: '600', color: '#000000', fontSize: '0.85rem' }}>{submission.email || 'N/A'}</span>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.15rem' }}>
                  <span style={{ fontWeight: '600', color: '#000000' }}>Subject:</span>
                  <button 
                    onClick={() => copyToClipboard(emailTemplate.subject, 'subject')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--primary-color)',
                      cursor: 'pointer',
                      fontSize: '0.75rem',
                      fontWeight: '600',
                      padding: 0
                    }}
                  >
                    {copiedSubject ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
                <div style={{
                  backgroundColor: '#ffffff',
                  border: '1px solid var(--border-color)',
                  padding: '0.5rem 0.65rem',
                  borderRadius: 'var(--radius-sm)',
                  fontWeight: '600',
                  fontFamily: 'system-ui',
                  fontSize: '0.8rem',
                  color: '#000000',
                  wordBreak: 'break-all'
                }}>
                  {emailTemplate.subject}
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.15rem' }}>
                  <span style={{ fontWeight: '600', color: '#000000' }}>Body Content:</span>
                  <button 
                    onClick={() => copyToClipboard(emailTemplate.body, 'body')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--primary-color)',
                      cursor: 'pointer',
                      fontSize: '0.75rem',
                      fontWeight: '600',
                      padding: 0
                    }}
                  >
                    {copiedBody ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
                <textarea 
                  readOnly
                  value={emailTemplate.body}
                  style={{
                    width: '100%',
                    height: '110px',
                    backgroundColor: '#ffffff',
                    border: '1px solid var(--border-color)',
                    padding: '0.5rem 0.65rem',
                    borderRadius: 'var(--radius-sm)',
                    fontFamily: 'system-ui',
                    fontSize: '0.8rem',
                    color: '#000000',
                    resize: 'none',
                    outline: 'none',
                    lineHeight: 1.4
                  }}
                />
              </div>
            </div>

            {/* Audit Logs / Info */}
            <div style={{
              marginTop: 'auto',
              backgroundColor: 'var(--background-color)',
              borderRadius: 'var(--radius-md)',
              padding: '1rem',
              border: '1px solid var(--border-color)',
              fontSize: '0.825rem',
              color: '#000000',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem'
            }}>
              <p style={{ fontWeight: '700', color: 'var(--primary-color)', margin: '0 0 0.25rem 0', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.35rem' }}>
                <FileWarning size={15} /> Submission Metadata
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <div><strong style={{ color: '#000000' }}>Record ID:</strong> {submission.id}</div>
                <div><strong style={{ color: '#000000' }}>PDF Attachment:</strong> {submission.pdfName || `${submission.trackingId}.pdf`}</div>
                <div><strong style={{ color: '#000000' }}>IPCR Rating:</strong> {submission.score}</div>
                <div><strong style={{ color: '#000000' }}>Status:</strong> {submission.status}</div>
                {submission.status === 'Rejected' && (
                  <div style={{ color: 'var(--error-color)', marginTop: '0.25rem' }}>
                    <strong>Rejection Notes:</strong> "{submission.rejectionReason}"
                  </div>
                )}
              </div>
            </div>

          </div>

        </div>
      </div>
    </div>
  );
}
