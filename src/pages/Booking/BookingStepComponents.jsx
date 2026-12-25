import { HeroButton, Heading } from '../../components';
import styles from './BookingPage.module.css';

const steps = ['Tickets', 'Seats', 'Guest Info', 'Review', 'Confirmed'];

export function ProgressBar({ rawStep, skipGuestInfo = false }) {
  const visibleSteps = skipGuestInfo ? steps.filter((label) => label !== 'Guest Info') : steps;
  const currentStep = skipGuestInfo && rawStep > 2 ? rawStep - 1 : rawStep;


  return (
    <div id="progressbar" className={styles.progress}>
      <ol className={styles.progressSegments} aria-label="Booking progress">
        {visibleSteps.map((label, index) => (
          <li
            aria-label={`${index + 1}. ${label}${skipGuestInfo && index === 2 ? ' (provided by your account)' : ''}`}
            aria-current={index === currentStep ? 'step' : undefined}
            className={[
              styles.progressStep,
              index === currentStep && styles.progressActive,
              index < currentStep && styles.progressCompleted,
            ].filter(Boolean).join(' ')}
            key={label}
          >
            <span className={styles.progressBar} aria-hidden="true" />
            <span className={styles.progressLabel}>{index + 1}. {label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function StepHeader({ title, description }) {
  return <div className="step-header"><Heading level={2} variant="bookingStepTitle">{title}</Heading>
    <p>{description}</p></div>

    ;
}

export function BookingStepHeader({
  title, description, currentStep, skipGuestInfo = false,
}) {
  return (
    <>
      <StepHeader title={title} description={description} />
      <ProgressBar rawStep={currentStep} skipGuestInfo={skipGuestInfo} />
    </>
  );
}

export function BookingLoader({ children, className = 'booking-loading' }) {
  return (
    <span className={className} role="status" aria-live="polite">
      <span className="loader" aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}

export function StepActions({ onBack, onContinue, continueLabel, continueDisabled = false }) {
  return (
    <div className="form-actions">
      <HeroButton variant={['primary', 'bookingAction']} direction="previous" onClick={onBack}>Back</HeroButton>
      <HeroButton variant={['primary', 'bookingAction']} direction="next" onClick={onContinue} disabled={continueDisabled}>{continueLabel}</HeroButton>
    </div>
  );
}
