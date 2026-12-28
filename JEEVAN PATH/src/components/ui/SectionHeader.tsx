import React from 'react';

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: 'left' | 'center';
  action?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  eyebrow,
  title,
  description,
  align = 'left',
  action,
}) => {
  return (
    <div className={`section-header ${align === 'center' ? 'section-header--center' : ''}`}>
      <div>
        {eyebrow && <div className="section-header__eyebrow">{eyebrow}</div>}
        <h2 className="section-header__title">{title}</h2>
        {description && <p className="section-header__desc">{description}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
};
