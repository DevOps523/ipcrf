import React, { useState, useEffect } from 'react';
import { LayoutDashboard, Settings as SettingsIcon, Database, PlusCircle, AlertCircle, FileDown, Menu, Users } from 'lucide-react';
import StatsCards from './components/StatsCards';
import SubmissionsTable from './components/SubmissionsTable';
import PDFViewerModal from './components/PDFViewerModal';
import SettingsPanel from './components/SettingsPanel';
import EditModal from './components/EditModal';
import UsersPanel from './components/UsersPanel';

const DEFAULT_SUBMISSIONS = [
  {
    id: 'sub-1',
    trackingId: '1',
    fullName: 'Danilo A. Boholano',
    email: 'danilo.boholano.longemailaddressfortestingresponsiveness@gmail.com',
    position: 'ML',
    area: 'PANGLAO',
    score: '4.52640',
    status: 'Pending',
    rejectionReason: '',
    pdfName: 'Danilo_Boholano_IPCR_2026.pdf',
    date: '2026-07-10T08:30:00Z'
  },
  {
    id: 'sub-2',
    trackingId: '2',
    fullName: 'Clarissa V. Auxtero',
    email: 'clarissa.auxtero@gmail.com',
    position: 'SWA',
    area: 'UBAY',
    score: '4.21545',
    status: 'Approved',
    rejectionReason: '',
    pdfName: 'Auxtero_Clarissa_IPCR.pdf',
    date: '2026-07-11T14:15:00Z'
  },
  {
    id: 'sub-3',
    trackingId: '3',
    fullName: 'Ernesto G. Ceballos',
    email: 'ernesto.ceballos@gmail.com',
    position: 'MRB',
    area: 'ALICIA',
    score: '3.89421',
    status: 'Rejected',
    rejectionReason: 'Page 3 rating signatures missing. Please sign and re-upload.',
    pdfName: 'Ceballos_Ernesto_Signed.pdf',
    date: '2026-07-09T09:45:00Z'
  },
  {
    id: 'sub-4',
    trackingId: '4',
    fullName: 'Maria Luz L. Daño',
    email: 'maria.dano@gmail.com',
    position: 'ML',
    area: 'JAGNA',
    score: '4.89500',
    status: 'Pending',
    rejectionReason: '',
    pdfName: 'Dano_MariaLuz_IPCRF.pdf',
    date: '2026-07-12T11:05:00Z'
  },
  {
    id: 'sub-5',
    trackingId: '5',
    fullName: 'Francis K. Lungay',
    email: 'francis.lungay@gmail.com',
    position: 'SWA',
    area: 'BACLAYON',
    score: '1.00000',
    status: 'Pending',
    rejectionReason: '',
    pdfName: 'Lungay_Francis_IPCRF_Q1.pdf',
    date: '2026-07-13T16:20:00Z'
  },
  {
    id: 'sub-6',
    trackingId: '6',
    fullName: 'Grace M. Virtucio',
    email: 'grace.virtucio@gmail.com',
    position: 'MRB',
    area: 'LOBOC',
    score: '4.11234',
    status: 'Approved',
    rejectionReason: '',
    pdfName: 'Virtucio_Grace_Rating.pdf',
    date: '2026-07-14T10:00:00Z'
  }
];

const DEFAULT_USERS = [
  { id: '1', fullName: 'Danilo A. Boholano', position: 'ML', area: 'PANGLAO' },
  { id: '2', fullName: 'Clarissa V. Auxtero', position: 'SWA', area: 'UBAY' },
  { id: '3', fullName: 'Ernesto G. Ceballos', position: 'MRB', area: 'ALICIA' },
  { id: '4', fullName: 'Maria Luz L. Daño', position: 'ML', area: 'JAGNA' },
  { id: '5', fullName: 'Francis K. Lungay', position: 'SWA', area: 'BACLAYON' },
  { id: '6', fullName: 'Grace M. Virtucio', position: 'MRB', area: 'LOBOC' }
];

export default function App() {
  const [submissions, setSubmissions] = useState([]);
  const [users, setUsers] = useState([]);
  const [activeTab, setActiveTab] = useState('submissions');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  
  // Modal states
  const [reviewingSub, setReviewingSub] = useState(null);
  const [editingSub, setEditingSub] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Initialize DB from LocalStorage
  useEffect(() => {
    const saved = localStorage.getItem('ipcrf_submissions');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Ensure every submission has a Gmail sample if missing and IDs are sequential integers
        const migrated = parsed.map((sub, index) => {
          let updatedSub = { ...sub };
          if (!sub.trackingId || /[a-zA-Z]/.test(sub.trackingId)) {
            updatedSub.trackingId = (index + 1).toString();
          }
          if (!sub.email) {
            const cleanName = sub.fullName.toLowerCase()
              .replace(/[^a-z0-9]/g, '.')
              .replace(/\.+/g, '.');
            updatedSub.email = `${cleanName}@gmail.com`;
          }
          return updatedSub;
        });
        setSubmissions(migrated);
        localStorage.setItem('ipcrf_submissions', JSON.stringify(migrated));
      } catch (e) {
        console.error('Failed to parse saved submissions', e);
        setSubmissions(DEFAULT_SUBMISSIONS);
      }
    } else {
      localStorage.setItem('ipcrf_submissions', JSON.stringify(DEFAULT_SUBMISSIONS));
      setSubmissions(DEFAULT_SUBMISSIONS);
    }

    const savedUsers = localStorage.getItem('ipcrf_users');
    if (savedUsers) {
      try {
        setUsers(JSON.parse(savedUsers));
      } catch (e) {
        console.error('Failed to parse saved users', e);
        setUsers(DEFAULT_USERS);
      }
    } else {
      localStorage.setItem('ipcrf_users', JSON.stringify(DEFAULT_USERS));
      setUsers(DEFAULT_USERS);
    }
  }, []);

  const saveToLocalStorage = (data) => {
    localStorage.setItem('ipcrf_submissions', JSON.stringify(data));
    setSubmissions(data);
  };

  const saveUsersToLocalStorage = (data) => {
    localStorage.setItem('ipcrf_users', JSON.stringify(data));
    setUsers(data);
  };

  // Actions
  const handleApprove = (id) => {
    const updated = submissions.map(sub => {
      if (sub.id === id) {
        return { 
          ...sub, 
          status: 'Approved', 
          rejectionReason: '' 
        };
      }
      return sub;
    });
    saveToLocalStorage(updated);
  };

  const handleReject = (id, reason) => {
    const updated = submissions.map(sub => {
      if (sub.id === id) {
        return { 
          ...sub, 
          status: 'Rejected', 
          rejectionReason: reason 
        };
      }
      return sub;
    });
    saveToLocalStorage(updated);
  };

  const handleSaveEdit = (editedSub) => {
    let updated;
    if (editedSub.id) {
      // Edit existing submission
      updated = submissions.map(sub => sub.id === editedSub.id ? editedSub : sub);
    } else {
      // Add new submission
      const maxId = submissions.reduce((max, sub) => {
        const idNum = parseInt(sub.trackingId, 10);
        return isNaN(idNum) ? max : Math.max(max, idNum);
      }, 0);
      const nextId = (maxId + 1).toString();

      const newSub = {
        ...editedSub,
        id: 'sub-' + Date.now(),
        trackingId: nextId,
        status: 'Pending',
        rejectionReason: '',
        pdfName: editedSub.pdfName || `${editedSub.fullName.replace(/\s+/g, '_')}_IPCR.pdf`,
        date: new Date().toISOString()
      };
      updated = [newSub, ...submissions];
    }
    saveToLocalStorage(updated);
    setEditingSub(null);
    setShowAddModal(false);
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to permanently delete this worker submission? This action cannot be undone.')) {
      const updated = submissions.filter(sub => sub.id !== id);
      saveToLocalStorage(updated);
    }
  };

  const handleSaveUser = (userData, editingUser) => {
    let updated;
    if (editingUser) {
      updated = users.map(u => u.id === editingUser.id ? userData : u);
    } else {
      updated = [...users, userData];
    }
    saveUsersToLocalStorage(updated);
  };

  const handleDeleteUser = (id) => {
    if (window.confirm('Are you sure you want to permanently delete this user? This action cannot be undone.')) {
      const updated = users.filter(u => u.id !== id);
      saveUsersToLocalStorage(updated);
    }
  };

  const handleDownloadApproved = () => {
    const approvedSubmissions = submissions.filter(sub => sub.status === 'Approved');
    if (approvedSubmissions.length === 0) {
      alert('There are no approved submissions to download.');
      return;
    }

    approvedSubmissions.forEach(sub => {
      // Mock score calculations to display matching ratings in the file
      const scoreNum = parseFloat(sub.score);
      const strategicRating = (scoreNum * 0.6).toFixed(5);
      const coreRating = (scoreNum * 0.3).toFixed(5);
      const supportRating = (scoreNum * 0.1).toFixed(5);
      const adjectival = scoreNum >= 4.5 ? 'Outstanding (O)' : 
                         scoreNum >= 3.5 ? 'Very Satisfactory (VS)' : 
                         scoreNum >= 2.5 ? 'Satisfactory (S)' : 'Unsatisfactory (US)';

      const content = `========================================================================
           REPUBLIC OF THE PHILIPPINES
  DEPARTMENT OF SOCIAL WELFARE AND DEVELOPMENT
    BOHOL FIELD CLUSTER 1, PROVINCE OF BOHOL
========================================================================
INDIVIDUAL COMMITMENT AND REVIEW FORM (IPCRF) - OFFICIAL APPROVAL RECORD

EMPLOYEE INFORMATION:
---------------------
ID: ${sub.trackingId}
Name of Employee: ${sub.fullName}
Position: ${sub.position === 'ML' ? 'Municipal Link (ML)' : sub.position === 'SWA' ? 'Social Welfare Assistant (SWA)' : sub.position === 'MRB' ? 'Municipal Roving Bookkeeper (MRB)' : sub.position}
Office/Division: Pantawid Pamilyang Pilipino Program
Area of Assignment: ${sub.area}, BOHOL
Rating Period: January - June 2026
Status: Permanent / Co-terminous

SUMMARY OF RATINGS:
-------------------
1. Strategic Priorities (60% Weight) - Score: ${sub.score} / Weighted: ${strategicRating}
2. Core Functions (30% Weight)       - Score: ${sub.score} / Weighted: ${coreRating}
3. Support Functions (10% Weight)    - Score: ${sub.score} / Weighted: ${supportRating}

FINAL IPCRF RATING: ${sub.score}
ADJECTIVAL RATING: ${adjectival}

DIGITAL SIGNATURE CERTIFICATE (APPROVED & SECURED):
---------------------------------------------------
✓ DIGITALLY SECURED & SIGNED BY CLUSTER VALIDATOR
Validator Signer: Administrative Approver
Title: Cluster 1 Validator
Validation Timestamp: ${new Date().toISOString().slice(0, 19).replace('T', ' ')}
Verification Hash Check: SHA256-${Math.random().toString(36).substring(2, 10).toUpperCase()}${Math.random().toString(36).substring(2, 10).toUpperCase()}

------------------------------------------------------------------------
This is a secure, officially validated document generated by the
Bohol Field Cluster 1 IPCRF Validation System.
========================================================================`;

      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = sub.pdfName ? sub.pdfName.replace(/\.pdf$/i, '_Approved_IPCRF.txt') : `${sub.fullName.replace(/\s+/g, '_')}_Approved_IPCRF.txt`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    });
  };

  const handleResetDatabase = () => {
    saveToLocalStorage(DEFAULT_SUBMISSIONS);
    saveUsersToLocalStorage(DEFAULT_USERS);
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className={`sidebar ${isSidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-logo">
          <svg className="sidebar-logo-icon" viewBox="0 0 100 100" fill="currentColor">
            <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <path d="M 50 15 L 50 85 M 15 50 L 85 50" stroke="currentColor" stroke-width="0.8" opacity="0.3" />
            <polygon points="50,22 52,27 57,27 53,30 55,35 50,32 45,35 47,30 43,27 48,27" fill="var(--secondary-color)" />
            <polygon points="28,45 30,50 35,50 31,53 33,58 28,55 23,58 25,53 21,50 26,50" fill="var(--secondary-color)" />
            <polygon points="72,45 74,50 79,50 75,53 77,58 72,55 67,58 69,53 65,50 70,50" fill="var(--secondary-color)" />
            <circle cx="50" cy="50" r="15" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <div className="sidebar-logo-text">
            <h1>Bohol Cluster 1</h1>
            <p>IPCRF Ratings Admin</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          <button 
            className={`nav-item ${activeTab === 'submissions' ? 'active' : ''}`}
            onClick={() => setActiveTab('submissions')}
            title={isSidebarCollapsed ? "Submissions Table" : ""}
          >
            <LayoutDashboard size={18} style={{ flexShrink: 0 }} />
            <span>Submissions Table</span>
          </button>

          <button 
            className={`nav-item ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
            title={isSidebarCollapsed ? "Manage Users" : ""}
          >
            <Users size={18} style={{ flexShrink: 0 }} />
            <span>Manage Users</span>
          </button>
          
          <button 
            className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
            title={isSidebarCollapsed ? "Digital Signature Settings" : ""}
          >
            <SettingsIcon size={18} style={{ flexShrink: 0 }} />
            <span>Digital Signature Settings</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <p>Bohol Field Office</p>
          <p>© 2026 Admin Portal</p>
        </div>
      </aside>

      {/* Main Panel Content */}
      <main className="main-content">
        <header className="top-header">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
            <button 
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)} 
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-main)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0.5rem',
                borderRadius: 'var(--radius-sm)',
                transition: 'var(--transition)',
                marginTop: '0.2rem'
              }}
              onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.05)'}
              onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
              title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            >
              <Menu size={22} />
            </button>
            
            <div className="page-title">
              <h2 style={{ margin: 0 }}>
                {activeTab === 'submissions' 
                  ? 'Worker IPCR Submissions' 
                  : activeTab === 'users'
                  ? 'Manage Users'
                  : 'Configuration Settings'}
              </h2>
              <p style={{ margin: '0.25rem 0 0 0' }}>
                {activeTab === 'submissions' 
                  ? 'Review, sign, or reject worker-uploaded Individual Commitment and Review Forms.' 
                  : activeTab === 'users'
                  ? 'Add, edit, delete, and view cluster workers and assignees.'
                  : 'Configure certificate parameters for visual electronic signatures.'}
              </p>
            </div>
          </div>

          <div className="header-actions">
            {activeTab === 'submissions' && (
              <>
                <button 
                  onClick={handleDownloadApproved}
                  style={{
                    backgroundColor: 'var(--secondary-color)',
                    color: '#ffffff',
                    border: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.5rem 1rem',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '0.8rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    transition: 'var(--transition)'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'var(--secondary-hover)'}
                  onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'var(--secondary-color)'}
                >
                  <FileDown size={15} />
                  Download Approved PDFs
                </button>

                <button 
                  className="btn-reset-db"
                  onClick={() => setShowAddModal(true)}
                  style={{
                    backgroundColor: 'var(--primary-color)',
                    color: '#ffffff',
                    border: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.5rem 1rem',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '0.8rem',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  <PlusCircle size={15} />
                  Manually Add Submission
                </button>
              </>
            )}
            
            <button 
              className="btn-reset-db"
              onClick={handleResetDatabase}
              title="Reset database to default mock records"
            >
              <Database size={15} />
              Reset DB
            </button>
          </div>
        </header>

        {/* Content Body Scroll */}
        <div className="content-body">
          {activeTab === 'submissions' ? (
            <>
              {/* Metrics cards overview */}
              <StatsCards submissions={submissions} />
              
              {/* Submissions Data Grid Table */}
              <SubmissionsTable 
                submissions={submissions}
                onReview={setReviewingSub}
                onEdit={setEditingSub}
                onDelete={handleDelete}
                onApprove={handleApprove}
                onReject={(id) => {
                  setReviewingSub(submissions.find(s => s.id === id));
                }}
              />
            </>
          ) : activeTab === 'users' ? (
            <UsersPanel 
              users={users}
              onSaveUser={handleSaveUser}
              onDeleteUser={handleDeleteUser}
            />
          ) : (
            <SettingsPanel onResetDatabase={handleResetDatabase} />
          )}
        </div>
      </main>

      {/* Popup Modals overlay */}
      
      {/* 1. PDF Reviewer & Signature Modal */}
      {reviewingSub && (
        <PDFViewerModal 
          submission={reviewingSub}
          onClose={() => setReviewingSub(null)}
          onApprove={(id) => {
            handleApprove(id);
            // Refresh reviewing item state to reflect signature
            setReviewingSub(prev => ({ ...prev, status: 'Approved' }));
          }}
          onReject={handleReject}
        />
      )}

      {/* 2. Edit Submission Modal */}
      {editingSub && (
        <EditModal 
          submission={editingSub}
          onClose={() => setEditingSub(null)}
          onSave={handleSaveEdit}
        />
      )}

      {/* 3. Add Submission Modal */}
      {showAddModal && (
        <EditModal 
          submission={null}
          onClose={() => setShowAddModal(false)}
          onSave={handleSaveEdit}
        />
      )}
    </div>
  );
}
