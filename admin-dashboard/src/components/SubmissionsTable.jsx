import React, { useState } from 'react';
import { Search, Edit3, Trash2, Eye, Check, X, ArrowUpDown, Info, Copy } from 'lucide-react';

const MUNICIPALITIES = [
  "ALBURQUERQUE", "ALICIA", "ANDA", "BACLAYON", "BATUAN", "BIEN UNIDO", "BILAR", 
  "CANDIJAY", "DAUIS", "DIMIAO", "DUERO", "GARCIA HERNANDEZ", "GUINDULMAN", "JAGNA", 
  "LILA", "LOAY", "LOBOC", "MABINI", "PANGLAO", "PILAR", "PRES. CARLOS P. GARCIA", 
  "SAN MIGUEL", "SIERRA BULLONES", "UBAY", "VALENCIA"
];

export default function SubmissionsTable({ submissions, onReview, onEdit, onDelete, onApprove, onReject }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [positionFilter, setPositionFilter] = useState('All');
  const [areaFilter, setAreaFilter] = useState('All');
  const [sortField, setSortField] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc'); // 'asc' or 'desc'
  const [copiedEmailId, setCopiedEmailId] = useState(null);

  const handleCopyEmail = (email, id) => {
    navigator.clipboard.writeText(email);
    setCopiedEmailId(id);
    setTimeout(() => setCopiedEmailId(null), 2000);
  };

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Filter Submissions
  const filteredSubmissions = submissions.filter(sub => {
    const matchesSearch = sub.fullName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          sub.trackingId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'All' || sub.status === statusFilter;
    const matchesPosition = positionFilter === 'All' || sub.position === positionFilter;
    const matchesArea = areaFilter === 'All' || sub.area === areaFilter;
    return matchesSearch && matchesStatus && matchesPosition && matchesArea;
  });

  // Sort Submissions
  const sortedSubmissions = [...filteredSubmissions].sort((a, b) => {
    let aVal = a[sortField];
    let bVal = b[sortField];

    if (sortField === 'score') {
      aVal = parseFloat(aVal);
      bVal = parseFloat(bVal);
    } else if (sortField === 'date') {
      aVal = new Date(a.date).getTime();
      bVal = new Date(b.date).getTime();
    } else {
      aVal = (aVal || '').toString().toLowerCase();
      bVal = (b || '').toString().toLowerCase();
    }

    if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  const getStatusBadgeStyle = (status) => {
    switch (status) {
      case 'Approved':
        return {
          backgroundColor: 'var(--success-light)',
          color: 'var(--success-color)',
          border: '1px solid rgba(16, 185, 129, 0.2)',
        };
      case 'Rejected':
        return {
          backgroundColor: 'var(--error-light)',
          color: 'var(--error-color)',
          border: '1px solid rgba(239, 68, 68, 0.2)',
        };
      default:
        return {
          backgroundColor: 'var(--warning-light)',
          color: 'var(--warning-color)',
          border: '1px solid rgba(245, 158, 11, 0.2)',
        };
    }
  };

  return (
    <div style={{ animation: 'slideUp 0.3s ease-out' }}>
      
      {/* Search and Filters Bar */}
      <div 
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '1rem',
          padding: '1.25rem',
          backgroundColor: '#ffffff',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-sm)',
          marginBottom: '1.5rem',
          alignItems: 'center'
        }}
      >
        {/* Search */}
        <div style={{ flex: '1', minWidth: '240px', position: 'relative' }}>
          <Search size={18} style={{
            position: 'absolute',
            left: '0.75rem',
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--text-muted)'
          }} />
          <input 
            type="text" 
            placeholder="Search by worker name or ID..."
            className="form-input"
            style={{ paddingLeft: '2.5rem' }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Status Filter */}
        <div style={{ minWidth: '130px' }}>
          <select 
            className="form-input" 
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        {/* Position Filter */}
        <div style={{ minWidth: '130px' }}>
          <select 
            className="form-input" 
            value={positionFilter}
            onChange={(e) => setPositionFilter(e.target.value)}
          >
            <option value="All">All Positions</option>
            <option value="ML">ML (Link)</option>
            <option value="SWA">SWA (Assistant)</option>
            <option value="MRB">MRB (Bookkeeper)</option>
          </select>
        </div>

        {/* Area Filter */}
        <div style={{ minWidth: '180px' }}>
          <select 
            className="form-input" 
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
          >
            <option value="All">All Municipalities</option>
            {MUNICIPALITIES.map(muni => (
              <option key={muni} value={muni}>{muni}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Table Card */}
      <div 
        style={{
          backgroundColor: '#ffffff',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-lg)',
          overflow: 'hidden'
        }}
      >
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ 
                backgroundColor: 'var(--primary-color)', 
                color: '#ffffff', 
                borderBottom: '2px solid var(--secondary-color)',
                fontSize: '0.75rem',
                fontWeight: '600',
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}>
                <th style={{ padding: '1rem 1.25rem' }}>ID</th>
                <th 
                  style={{ padding: '1rem 1.25rem', cursor: 'pointer' }}
                  onClick={() => handleSort('fullName')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    Full Name <ArrowUpDown size={12} />
                  </div>
                </th>
                <th style={{ padding: '1rem 1.25rem' }}>Gmail</th>
                <th style={{ padding: '1rem 1.25rem' }}>Position</th>
                <th style={{ padding: '1rem 1.25rem' }}>Area of Assignment</th>
                <th 
                  style={{ padding: '1rem 1.25rem', cursor: 'pointer' }}
                  onClick={() => handleSort('score')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    IPCR Score <ArrowUpDown size={12} />
                  </div>
                </th>
                <th style={{ padding: '1rem 1.25rem' }}>Status</th>
                <th 
                  style={{ padding: '1rem 1.25rem', cursor: 'pointer' }}
                  onClick={() => handleSort('date')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    Submitted <ArrowUpDown size={12} />
                  </div>
                </th>
                <th style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            
            <tbody>
              {sortedSubmissions.length > 0 ? (
                sortedSubmissions.map((sub, idx) => (
                  <tr 
                    key={sub.id} 
                    style={{ 
                      borderBottom: '1px solid var(--border-color)', 
                      backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                      transition: 'var(--transition)'
                    }}
                    onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(15, 43, 92, 0.02)'}
                    onMouseOut={(e) => e.currentTarget.style.backgroundColor = idx % 2 === 0 ? '#ffffff' : '#f8fafc'}
                  >
                    {/* Tracking ID */}
                    <td style={{ padding: '1rem 1.25rem', fontWeight: '600', color: 'var(--primary-color)', fontFamily: 'monospace' }}>
                      {sub.trackingId}
                    </td>
                    
                    {/* Full Name */}
                    <td style={{ padding: '1rem 1.25rem', fontWeight: '600' }}>
                      {sub.fullName}
                    </td>
                    
                    {/* Gmail */}
                    <td 
                      style={{ 
                        padding: '1rem 1.25rem', 
                        maxWidth: '240px'
                      }}
                      title={sub.email || 'N/A'}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', width: '100%' }}>
                        <span style={{ 
                          color: '#000000', 
                          fontFamily: 'monospace', 
                          fontSize: '0.875rem',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          flex: 1
                        }}>
                          {sub.email || 'N/A'}
                        </span>
                        {sub.email && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopyEmail(sub.email, sub.id);
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: copiedEmailId === sub.id ? 'var(--success-color)' : 'var(--text-muted)',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              padding: '2px',
                              borderRadius: 'var(--radius-sm)',
                              transition: 'var(--transition)'
                            }}
                            onMouseOver={(e) => { if (copiedEmailId !== sub.id) e.currentTarget.style.color = 'var(--primary-color)'; }}
                            onMouseOut={(e) => { if (copiedEmailId !== sub.id) e.currentTarget.style.color = 'var(--text-muted)'; }}
                            title="Copy email to clipboard"
                          >
                            {copiedEmailId === sub.id ? <Check size={14} /> : <Copy size={14} />}
                          </button>
                        )}
                      </div>
                    </td>
                    
                    {/* Position */}
                    <td style={{ padding: '1rem 1.25rem' }}>
                      <span style={{
                        padding: '0.2rem 0.5rem',
                        backgroundColor: '#f1f5f9',
                        color: '#000000',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.75rem',
                        fontWeight: '600'
                      }}>
                        {sub.position}
                      </span>
                    </td>
                    
                    {/* Area of Assignment */}
                    <td style={{ padding: '1rem 1.25rem', color: '#000000' }}>
                      {sub.area}
                    </td>
                    
                    {/* IPCR Score */}
                    <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: '600' }}>
                      {sub.score}
                    </td>
                    
                    {/* Status Badge */}
                    <td style={{ padding: '1rem 1.25rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          padding: '0.25rem 0.75rem',
                          borderRadius: '50px',
                          fontSize: '0.75rem',
                          fontWeight: '600',
                          ...getStatusBadgeStyle(sub.status)
                        }}>
                          {sub.status}
                        </span>
                        {sub.status === 'Rejected' && sub.rejectionReason && (
                          <div 
                            title={`Reason: ${sub.rejectionReason}`}
                            style={{ cursor: 'help', color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}
                          >
                            <Info size={14} />
                          </div>
                        )}
                      </div>
                    </td>
                    
                    {/* Date Submitted */}
                    <td style={{ padding: '1rem 1.25rem', color: '#000000', fontSize: '0.85rem' }}>
                      {new Date(sub.date).toLocaleDateString(undefined, { 
                        year: 'numeric', 
                        month: 'short', 
                        day: 'numeric' 
                      })}
                    </td>
                    
                    {/* Actions */}
                    <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', alignItems: 'center' }}>
                        
                        {/* Eye / Review Icon */}
                        <button 
                          title="Review PDF & Sign"
                          onClick={() => onReview(sub)}
                          style={{
                            border: '1px solid var(--border-color)',
                            backgroundColor: '#ffffff',
                            color: 'var(--primary-color)',
                            borderRadius: 'var(--radius-md)',
                            padding: '0.35rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            transition: 'var(--transition)'
                          }}
                          onMouseOver={(e) => {
                            e.currentTarget.style.backgroundColor = 'var(--primary-color)';
                            e.currentTarget.style.color = '#ffffff';
                          }}
                          onMouseOut={(e) => {
                            e.currentTarget.style.backgroundColor = '#ffffff';
                            e.currentTarget.style.color = 'var(--primary-color)';
                          }}
                        >
                          <Eye size={15} />
                        </button>

                        {/* Edit Action */}
                        <button 
                          title="Edit Details"
                          onClick={() => onEdit(sub)}
                          style={{
                            border: '1px solid var(--border-color)',
                            backgroundColor: '#ffffff',
                            color: 'var(--text-main)',
                            borderRadius: 'var(--radius-md)',
                            padding: '0.35rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            transition: 'var(--transition)'
                          }}
                          onMouseOver={(e) => {
                            e.currentTarget.style.backgroundColor = '#f1f5f9';
                          }}
                          onMouseOut={(e) => {
                            e.currentTarget.style.backgroundColor = '#ffffff';
                          }}
                        >
                          <Edit3 size={15} />
                        </button>

                        {/* Quick Approve (Only if Pending) */}
                        {sub.status === 'Pending' && (
                          <>
                            <button 
                              title="Quick Approve"
                              onClick={() => onApprove(sub)}
                              style={{
                                border: '1px solid rgba(16, 185, 129, 0.2)',
                                backgroundColor: 'var(--success-light)',
                                color: 'var(--success-color)',
                                borderRadius: 'var(--radius-md)',
                                padding: '0.35rem',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                transition: 'var(--transition)'
                              }}
                              onMouseOver={(e) => {
                                e.currentTarget.style.backgroundColor = 'var(--success-color)';
                                e.currentTarget.style.color = '#ffffff';
                              }}
                              onMouseOut={(e) => {
                                e.currentTarget.style.backgroundColor = 'var(--success-light)';
                                e.currentTarget.style.color = 'var(--success-color)';
                              }}
                            >
                              <Check size={15} />
                            </button>
                            
                            <button 
                              title="Quick Reject"
                              onClick={() => onReject(sub)}
                              style={{
                                border: '1px solid rgba(239, 68, 68, 0.2)',
                                backgroundColor: 'var(--error-light)',
                                color: 'var(--error-color)',
                                borderRadius: 'var(--radius-md)',
                                padding: '0.35rem',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                transition: 'var(--transition)'
                              }}
                              onMouseOver={(e) => {
                                e.currentTarget.style.backgroundColor = 'var(--error-color)';
                                e.currentTarget.style.color = '#ffffff';
                              }}
                              onMouseOut={(e) => {
                                e.currentTarget.style.backgroundColor = 'var(--error-light)';
                                e.currentTarget.style.color = 'var(--error-color)';
                              }}
                            >
                              <X size={15} />
                            </button>
                          </>
                        )}

                        {/* Delete Action */}
                        <button 
                          title="Delete Record"
                          onClick={() => onDelete(sub.id)}
                          style={{
                            border: '1px solid rgba(239, 68, 68, 0.1)',
                            backgroundColor: 'rgba(239, 68, 68, 0.03)',
                            color: 'var(--error-color)',
                            borderRadius: 'var(--radius-md)',
                            padding: '0.35rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            transition: 'var(--transition)'
                          }}
                          onMouseOver={(e) => {
                            e.currentTarget.style.backgroundColor = 'var(--error-color)';
                            e.currentTarget.style.color = '#ffffff';
                          }}
                          onMouseOut={(e) => {
                            e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.03)';
                            e.currentTarget.style.color = 'var(--error-color)';
                          }}
                        >
                          <Trash2 size={15} />
                        </button>

                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No submissions matched the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        
        {/* Table Footer / Counter */}
        <div style={{
          padding: '0.75rem 1.25rem',
          borderTop: '1px solid var(--border-color)',
          fontSize: '0.75rem',
          color: 'var(--text-muted)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: '#f8fafc'
        }}>
          <div>
            Showing <strong>{sortedSubmissions.length}</strong> of <strong>{submissions.length}</strong> entries
          </div>
          <div>
            Bohol Cluster 1 IPCRF Validation System
          </div>
        </div>
      </div>

    </div>
  );
}
