import React, { useState } from 'react';
import { Star, ShieldCheck, Flag, CheckCircle2 } from 'lucide-react';
import { PatientReview } from '../../types/hospital';
import { reportReviewInDb } from '../../services/authClient';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { Modal } from '../ui/Modal';

interface ReviewSectionProps {
  title: string;
  subject: 'hospital' | 'doctor';
  averageRating: number | null | undefined;
  reviewCount: number | null | undefined;
  reviews: PatientReview[];
}

const REPORT_REASONS = [
  { value: 'Abusive or offensive language', label: 'Abusive or offensive language' },
  { value: 'Spam or promotional content', label: 'Spam or promotional content' },
  { value: 'Privacy or personal data violation', label: 'Privacy or personal data violation' },
  { value: 'Unrelated to clinical care', label: 'Unrelated to clinical care' },
];

function formatReviewDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export const ReviewSection: React.FC<ReviewSectionProps> = ({
  title,
  subject,
  averageRating,
  reviewCount,
  reviews,
}) => {
  const { user } = useAuth();
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0].value);
  const [reportStatus, setReportStatus] = useState('');
  const [reportError, setReportError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const hasReviews = reviews.length > 0 && averageRating !== null && averageRating !== undefined;

  const handleSubmitReport = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reportTargetId) return;
    setReportError('');
    setReportStatus('');
    setSubmitting(true);
    try {
      const res = await reportReviewInDb(reportTargetId, reportReason);
      setReportStatus(res.message);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to report review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card padded="lg" className="stack-md">
      <div className="row-wrap" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>{title}</h2>
        {hasReviews && (
          <div className="row-wrap">
            <Badge variant="sage">
              <Star size={14} />
              {averageRating.toFixed(1)} / 5.0
            </Badge>
            <span style={{ fontSize: '0.84rem', color: 'var(--color-ink-muted)' }}>
              ({reviewCount ?? reviews.length}{' '}
              {(reviewCount ?? reviews.length) === 1 ? 'verified review' : 'verified reviews'})
            </span>
          </div>
        )}
      </div>

      {reviews.length === 0 ? (
        <div
          style={{
            padding: 'var(--space-5)',
            borderRadius: 'var(--radius-md)',
            border: '1px dashed var(--color-border-default)',
            backgroundColor: 'var(--color-bg-canvas)',
          }}
        >
          <p style={{ fontSize: '0.94rem', fontWeight: 600, color: 'var(--color-ink-primary)' }}>
            No patient reviews yet.
          </p>
          <p style={{ fontSize: '0.84rem', marginTop: '4px' }}>
            Ratings and reviews are calculated dynamically from authenticated patients who
            have completed a verified appointment.
          </p>
        </div>
      ) : (
        <div className="stack-sm">
          {reviews.map((review) => {
            const primaryScore =
              subject === 'hospital'
                ? review.hospitalRating ?? review.rating
                : review.doctorRating ?? review.rating;

            return (
              <div
                key={review.id}
                style={{
                  padding: 'var(--space-4)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border-subtle)',
                  backgroundColor: 'var(--color-bg-canvas)',
                }}
                className="stack-sm"
              >
                <div
                  className="row-wrap"
                  style={{ justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div className="row-wrap" style={{ gap: '0.5rem' }}>
                    <strong>{review.patientName}</strong>
                    {review.verifiedVisit && (
                      <Badge variant="sage">
                        <ShieldCheck size={12} />
                        Verified Patient
                      </Badge>
                    )}
                    {review.moderationStatus === 'FLAGGED' && (
                      <Badge variant="coral">Under Moderation Review</Badge>
                    )}
                  </div>

                  <span style={{ fontSize: '0.78rem', color: 'var(--color-ink-muted)' }}>
                    {formatReviewDate(review.createdAt)}
                  </span>
                </div>

                <div className="row-wrap" style={{ gap: '0.45rem' }}>
                  <Badge variant="blue">
                    <Star size={12} />
                    {subject === 'hospital' ? 'Hospital' : 'Doctor'} Rating: {primaryScore} / 5
                  </Badge>
                  {review.hospitalRating && subject === 'doctor' && (
                    <Badge variant="neutral">Hospital: {review.hospitalRating} / 5</Badge>
                  )}
                  {review.doctorRating && subject === 'hospital' && (
                    <Badge variant="neutral">Doctor: {review.doctorRating} / 5</Badge>
                  )}
                </div>

                <p style={{ fontSize: '0.92rem', lineHeight: 1.65 }}>{review.comment}</p>

                <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => {
                      setReportTargetId(review.id);
                      setReportStatus('');
                      setReportError('');
                    }}
                  >
                    <Flag size={13} />
                    Report Review
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={Boolean(reportTargetId)}
        title="Report Review for Moderation"
        onClose={() => setReportTargetId(null)}
      >
        {!user ? (
          <p style={{ fontSize: '0.9rem' }}>
            Please sign in to report a review for moderation.
          </p>
        ) : reportStatus ? (
          <div className="stack-md">
            <div className="notice-banner notice-banner--sage">
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{reportStatus}</span>
            </div>
            <Button variant="primary" onClick={() => setReportTargetId(null)}>
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmitReport} className="stack-md">
            <p style={{ fontSize: '0.88rem' }}>
              Flagged reviews are reviewed for abusive or prohibited content without
              altering original patient meaning.
            </p>
            <Select
              label="Reason for Report"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              options={REPORT_REASONS}
            />
            {reportError && (
              <p className="field__error" role="alert">
                {reportError}
              </p>
            )}
            <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={() => setReportTargetId(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Report'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </Card>
  );
};
