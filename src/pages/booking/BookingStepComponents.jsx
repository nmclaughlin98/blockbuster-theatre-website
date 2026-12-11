import { HeroButton, Heading } from '../../components';

const steps = ['Tickets', 'Select Seats', 'Guest Info', 'Review', 'Confirmed'];

export function ProgressBar({ currentStep: rawStep, skipGuestInfo = false }) {
  const visibleSteps = skipGuestInfo ? steps.filter((label) => label !== 'Guest Info') : steps;
  const currentStep = skipGuestInfo && rawStep > 2 ? rawStep - 1 : rawStep;

  return (
    <div id="progressbar" className="booking-progress">
      <ol className="booking-progress-segments" aria-label="Booking progress">
        {visibleSteps.map((label, index) => (
          <li
            aria-label={label}
            aria-current={index === currentStep ? 'step' : undefined}
            className={`${index === currentStep ? 'active' : ''} ${index < currentStep || (index === currentStep && currentStep === visibleSteps.length - 1) ? 'completed' : ''
              }`}
            key={label}
          >
            <span aria-hidden="true" />
          </li>
        ))}
      </ol>
    </div>
  );
}

export function StepHeader({ title, description }) {
  return (
    <div className="step-header">
      <Heading level={2} variant="bookingStepTitle">{title}</Heading>
      <p>{description}</p>
    </div>
  );
}

export function BookingStepHeader({
  title, description, currentStep, skipGuestInfo = false,
}) {
  return (
    <>
      <StepHeader title={title} description={description} />
      <ProgressBar currentStep={currentStep} skipGuestInfo={skipGuestInfo} />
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
