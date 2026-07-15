import React, { useState, useEffect } from 'react';
import { Search, Edit3, Trash2, PlusCircle, ArrowUpDown, X } from 'lucide-react';

const MUNICIPALITIES = [
  "ALBURQUERQUE", "ALICIA", "ANDA", "BACLAYON", "BATUAN", "BIEN UNIDO", "BILAR", 
  "CANDIJAY", "DAUIS", "DIMIAO", "DUERO", "GARCIA HERNANDEZ", "GUINDULMAN", "JAGNA", 
  "LILA", "LOAY", "LOBOC", "MABINI", "PANGLAO", "PILAR", "PRES. CARLOS P. GARCIA", 
  "SAN MIGUEL", "SIERRA BULLONES", "UBAY", "VALENCIA"
];

export default function UsersPanel({ users, onSaveUser, onDeleteUser }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [positionFilter, setPositionFilter] = useState('All');
  const [areaFilter, setAreaFilter] = useState('All');
  
  const [sortField, setSortField] = useState('id');
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' or 'desc'
  
  const [showModal, setShowModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Reset page to 1 when filters or search term changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, positionFilter, areaFilter]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Filter Users
  const filteredUsers = users.filter(user => {
    const matchesSearch = 
      user.fullName.toLowerCase().includes(searchTerm.toLowerCase()) || 
      user.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesPosition = positionFilter === 'All' || user.position === positionFilter;
    const matchesArea = areaFilter === 'All' || user.area === areaFilter;
    return matchesSearch && matchesPosition && matchesArea;
  });

  // Sort Users
  const sortedUsers = [...filteredUsers].sort((a, b) => {
    let aVal = a[sortField] || '';
    let bVal = b[sortField] || '';

    // Handle numeric ID sorting if applicable
    if (sortField === 'id') {
      const aNum = parseInt(aVal, 10);
      const bNum = parseInt(bVal, 10);
      if (!isNaN(aNum) && !isNaN(bNum)) {
        aVal = aNum;
        bVal = bNum;
      }
    } else {
      aVal = aVal.toString().toLowerCase();
      bVal = bVal.toString().toLowerCase();
    }

    if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  // Pagination calculations
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = sortedUsers.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(sortedUsers.length / itemsPerPage);

  const handleOpenAddModal = () => {
    setSelectedUser(null);
    setShowModal(true);
  };

  const handleOpenEditModal = (user) => {
    setSelectedUser(user);
    setShowModal(true);
  };

  return (
    <div style={{ animation: 'slideUp 0.3s ease-out' }}>
      
      {/* Top action bar when UsersPanel is shown */}
      <div style={{
        display: 'flex',
        justifyContent: 'flex-end',
        marginBottom: '1rem'
      }}>
        <button 
          onClick={handleOpenAddModal}
          style={{
            backgroundColor: 'var(--primary-color)',
            color: '#ffffff',
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.6rem 1.2rem',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.85rem',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'var(--transition)'
          }}
          onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'var(--primary-hover)'}
          onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'var(--primary-color)'}
        >
          <PlusCircle size={16} />
          Add User
        </button>
      </div>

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
            placeholder="Search by name or ID..."
            className="form-input"
            style={{ paddingLeft: '2.5rem' }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Position Filter */}
        <div style={{ minWidth: '150px' }}>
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
        <div style={{ minWidth: '200px' }}>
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
                <th 
                  style={{ padding: '1rem 1.25rem', cursor: 'pointer', width: '120px' }}
                  onClick={() => handleSort('id')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    User ID <ArrowUpDown size={12} />
                  </div>
                </th>
                <th 
                  style={{ padding: '1rem 1.25rem', cursor: 'pointer' }}
                  onClick={() => handleSort('fullName')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    Full Name <ArrowUpDown size={12} />
                  </div>
                </th>
                <th style={{ padding: '1rem 1.25rem' }}>Position</th>
                <th style={{ padding: '1rem 1.25rem' }}>Area of Assignment</th>
                <th style={{ padding: '1rem 1.25rem', textAlign: 'right', width: '150px' }}>Actions</th>
              </tr>
            </thead>
            
            <tbody>
              {currentItems.length > 0 ? (
                currentItems.map((user, idx) => (
                  <tr 
                    key={user.id} 
                    style={{ 
                      borderBottom: '1px solid var(--border-color)', 
                      backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                      transition: 'var(--transition)'
                    }}
                    onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(15, 43, 92, 0.02)'}
                    onMouseOut={(e) => e.currentTarget.style.backgroundColor = idx % 2 === 0 ? '#ffffff' : '#f8fafc'}
                  >
                    {/* User ID */}
                    <td style={{ padding: '1rem 1.25rem', fontWeight: '600', color: 'var(--primary-color)', fontFamily: 'monospace' }}>
                      {user.id}
                    </td>
                    
                    {/* Full Name */}
                    <td style={{ padding: '1rem 1.25rem', fontWeight: '600' }}>
                      {user.fullName}
                    </td>
                    
                    {/* Position */}
                    <td style={{ padding: '1rem 1.25rem' }}>
                      <span style={{
                        padding: '0.2rem 0.5rem',
                        backgroundColor: '#f1f5f9',
                        color: '#000000',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.75rem',
                        fontWeight: '600',
                        border: '1px solid var(--border-color)'
                      }}>
                        {user.position === 'ML' ? 'ML (Link)' : 
                         user.position === 'SWA' ? 'SWA (Assistant)' : 
                         user.position === 'MRB' ? 'MRB (Bookkeeper)' : user.position}
                      </span>
                    </td>
                    
                    {/* Area of Assignment */}
                    <td style={{ padding: '1rem 1.25rem', color: 'var(--text-muted)', fontWeight: '500' }}>
                      {user.area}
                    </td>
                    
                    {/* Actions */}
                    <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                        <button
                          onClick={() => handleOpenEditModal(user)}
                          style={{
                            backgroundColor: 'transparent',
                            border: 'none',
                            color: 'var(--primary-color)',
                            cursor: 'pointer',
                            padding: '0.25rem',
                            borderRadius: 'var(--radius-sm)',
                            display: 'flex',
                            alignItems: 'center',
                            transition: 'var(--transition)'
                          }}
                          onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(15, 43, 92, 0.05)'}
                          onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                          title="Edit User"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          onClick={() => onDeleteUser(user.id)}
                          style={{
                            backgroundColor: 'transparent',
                            border: 'none',
                            color: 'var(--error-color)',
                            cursor: 'pointer',
                            padding: '0.25rem',
                            borderRadius: 'var(--radius-sm)',
                            display: 'flex',
                            alignItems: 'center',
                            transition: 'var(--transition)'
                          }}
                          onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'var(--error-light)'}
                          onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                          title="Delete User"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No users found matching current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {sortedUsers.length > 0 && (
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '1rem 1.25rem',
            backgroundColor: '#ffffff',
            borderTop: '1px solid var(--border-color)',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, sortedUsers.length)} of {sortedUsers.length} entries
            </div>
            <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                style={{
                  padding: '0.35rem 0.75rem',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: '#ffffff',
                  color: currentPage === 1 ? 'var(--text-muted)' : 'var(--text-main)',
                  fontSize: '0.8rem',
                  fontWeight: '500',
                  cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                  opacity: currentPage === 1 ? 0.5 : 1,
                  transition: 'var(--transition)'
                }}
                onMouseOver={(e) => { if (currentPage !== 1) e.currentTarget.style.backgroundColor = '#f1f5f9'; }}
                onMouseOut={(e) => { if (currentPage !== 1) e.currentTarget.style.backgroundColor = '#ffffff'; }}
              >
                Previous
              </button>
              
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  style={{
                    padding: '0.35rem 0.75rem',
                    border: '1px solid ' + (currentPage === page ? 'var(--primary-color)' : 'var(--border-color)'),
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: currentPage === page ? 'var(--primary-color)' : '#ffffff',
                    color: currentPage === page ? '#ffffff' : 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: currentPage === page ? '600' : '500',
                    cursor: 'pointer',
                    transition: 'var(--transition)'
                  }}
                  onMouseOver={(e) => { if (currentPage !== page) e.currentTarget.style.backgroundColor = '#f1f5f9'; }}
                  onMouseOut={(e) => { if (currentPage !== page) e.currentTarget.style.backgroundColor = '#ffffff'; }}
                >
                  {page}
                </button>
              ))}
              
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                style={{
                  padding: '0.35rem 0.75rem',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: '#ffffff',
                  color: currentPage === totalPages ? 'var(--text-muted)' : 'var(--text-main)',
                  fontSize: '0.8rem',
                  fontWeight: '500',
                  cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                  opacity: currentPage === totalPages ? 0.5 : 1,
                  transition: 'var(--transition)'
                }}
                onMouseOver={(e) => { if (currentPage !== totalPages) e.currentTarget.style.backgroundColor = '#f1f5f9'; }}
                onMouseOut={(e) => { if (currentPage !== totalPages) e.currentTarget.style.backgroundColor = '#ffffff'; }}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Form Modal */}
      {showModal && (
        <UserFormModal 
          user={selectedUser}
          existingUsers={users}
          onClose={() => setShowModal(false)}
          onSave={(userData) => {
            onSaveUser(userData, selectedUser);
            setShowModal(false);
          }}
        />
      )}

    </div>
  );
}

/* User Form Modal Sub-component */
function UserFormModal({ user, existingUsers, onClose, onSave }) {
  const [id, setId] = useState('');
  const [fullName, setFullName] = useState('');
  const [position, setPosition] = useState('');
  const [area, setArea] = useState('');
  
  const [errors, setErrors] = useState({});

  React.useEffect(() => {
    if (user) {
      setId(user.id);
      setFullName(user.fullName);
      setPosition(user.position);
      setArea(user.area);
    } else {
      setId('');
      setFullName('');
      setPosition('');
      setArea('');
    }
    setErrors({});
  }, [user]);

  const validate = () => {
    const newErrors = {};

    // ID validation
    if (!id.trim()) {
      newErrors.id = 'User ID is required';
    } else if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      newErrors.id = 'Alphanumeric, dashes, and underscores only';
    } else if (!user || user.id !== id) {
      // Check for uniqueness if creating new user or changing ID
      const exists = existingUsers.some(u => u.id.toLowerCase() === id.trim().toLowerCase());
      if (exists) {
        newErrors.id = 'User ID already exists';
      }
    }

    // Full Name validation
    if (!fullName.trim()) {
      newErrors.fullName = 'Full name is required';
    }

    // Position validation
    if (!position) {
      newErrors.position = 'Please select a position';
    }

    // Area of Assignment validation
    if (!area) {
      newErrors.area = 'Please select an area of assignment';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    onSave({
      id: id.trim(),
      fullName: fullName.trim(),
      position,
      area
    });
  };

  return (
    <div className="modal-backdrop">
      <div 
        style={{
          backgroundColor: '#ffffff',
          width: '90%',
          maxWidth: '650px',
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
          <h3 style={{ fontFamily: 'Playfair Display', fontSize: '1.2rem', fontWeight: '700' }}>
            {user ? 'Edit User Record' : 'Add New User'}
          </h3>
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

        {/* Form Body - Grid Layout with 2 Columns */}
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem' }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '1.25rem',
            marginBottom: '1.75rem'
          }}>
            {/* User ID Field */}
            <div>
              <label className="form-label">User ID / Employee ID</label>
              <input 
                type="text" 
                className="form-input" 
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="e.g. 101"
                disabled={!!user} // Standard practice: ID is primary key and disabled during edit
                style={errors.id ? { borderColor: 'var(--error-color)' } : {}}
              />
              {errors.id && (
                <span style={{ color: 'var(--error-color)', fontSize: '0.75rem', marginTop: '0.25rem', display: 'block' }}>
                  {errors.id}
                </span>
              )}
            </div>

            {/* Full Name Field */}
            <div>
              <label className="form-label">Full Name</label>
              <input 
                type="text" 
                className="form-input" 
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Danilo A. Boholano"
                style={errors.fullName ? { borderColor: 'var(--error-color)' } : {}}
              />
              {errors.fullName && (
                <span style={{ color: 'var(--error-color)', fontSize: '0.75rem', marginTop: '0.25rem', display: 'block' }}>
                  {errors.fullName}
                </span>
              )}
            </div>

            {/* Position Field */}
            <div>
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

            {/* Area of Assignment Field */}
            <div>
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
              Submit
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
