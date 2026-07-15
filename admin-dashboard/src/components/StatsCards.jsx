import React from 'react';
import { FileText, Clock, CheckCircle, XCircle, BarChart2 } from 'lucide-react';

export default function StatsCards({ submissions }) {
  const total = submissions.length;
  const pending = submissions.filter(s => s.status === 'Pending').length;
  const approved = submissions.filter(s => s.status === 'Approved').length;
  const rejected = submissions.filter(s => s.status === 'Rejected').length;
  
  // Calculate average IPCR score
  const validScores = submissions
    .map(s => parseFloat(s.score))
    .filter(val => !isNaN(val));
  const average = validScores.length > 0
    ? (validScores.reduce((acc, curr) => acc + curr, 0) / validScores.length).toFixed(5)
    : '0.00000';

  const cards = [
    {
      title: 'Total Submissions',
      value: total,
      icon: <FileText size={20} className="text-navy" />,
      bg: 'rgba(15, 43, 92, 0.05)',
      borderColor: 'var(--primary-color)',
    },
    {
      title: 'Pending Review',
      value: pending,
      icon: <Clock size={20} className="text-warning" />,
      bg: 'var(--warning-light)',
      borderColor: 'var(--warning-color)',
    },
    {
      title: 'Approved Submissions',
      value: approved,
      icon: <CheckCircle size={20} className="text-success" />,
      bg: 'var(--success-light)',
      borderColor: 'var(--success-color)',
    },
    {
      title: 'Rejected Submissions',
      value: rejected,
      icon: <XCircle size={20} className="text-error" />,
      bg: 'var(--error-light)',
      borderColor: 'var(--error-color)',
    },
    {
      title: 'Avg IPCR Rating',
      value: average,
      icon: <BarChart2 size={20} className="text-gold" />,
      bg: 'rgba(207, 160, 84, 0.1)',
      borderColor: 'var(--secondary-color)',
    }
  ];

  return (
    <div className="grid-cols-5">
      {cards.map((card, idx) => (
        <div 
          key={idx} 
          className="stats-card" 
          style={{
            backgroundColor: 'var(--card-background)',
            border: '1px solid var(--border-color)',
            borderLeft: `4px solid ${card.borderColor}`,
            borderRadius: 'var(--radius-md)',
            padding: '1.25rem',
            boxShadow: 'var(--shadow-sm)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            animation: 'slideUp 0.3s ease-out'
          }}
        >
          <div>
            <span style={{ 
              fontSize: '0.7rem', 
              fontWeight: '600', 
              color: 'var(--text-muted)', 
              textTransform: 'uppercase',
              letterSpacing: '0.05em' 
            }}>
              {card.title}
            </span>
            <h3 style={{ 
              fontSize: '1.5rem', 
              fontWeight: '700', 
              color: 'var(--text-main)',
              marginTop: '0.25rem',
              fontFamily: card.title.includes('Avg') ? 'monospace' : 'inherit'
            }}>
              {card.value}
            </h3>
          </div>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '50%',
            backgroundColor: card.bg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            {card.icon}
          </div>
        </div>
      ))}
    </div>
  );
}
