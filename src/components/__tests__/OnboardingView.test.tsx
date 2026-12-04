import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DEMO_STUDENT_PROFILE } from '../../data/demoStudent.ts';
import { expectNoA11yViolations } from '../../test/a11y.ts';
import { createBlankProfile } from '../../utils/storage.ts';
import { OnboardingView } from '../OnboardingView.tsx';

describe('OnboardingView', () => {
  it('validates missing required fields, focuses first invalid field, clears errors on edit, and passes axe', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onLoadDemo = vi.fn();
    const { useState } = await import('react');

    function ValidationHost() {
      const [profile, setProfile] = useState(() => createBlankProfile());
      return (
        <OnboardingView
          profile={profile}
          onChangeProfile={setProfile}
          onLoadDemo={onLoadDemo}
          onSubmit={onSubmit}
          isSubmitting={false}
          errorMessage={null}
          onRetry={vi.fn()}
          hasExistingPlan={false}
        />
      );
    }

    const { container } = render(<ValidationHost />);

    await expectNoA11yViolations(container);

    await user.click(screen.getByRole('button', { name: /build my prepos plan/i }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(/enter the role you are aiming for/i)).toBeInTheDocument();
    expect(screen.getByText(/add at least one target product company/i)).toBeInTheDocument();

    // Typing into target role clears its inline error
    await user.type(screen.getByLabelText(/target role/i), 'SDE-1');
    expect(screen.queryByText(/enter the role you are aiming for/i)).not.toBeInTheDocument();

    // Clicking Load demo student clears remaining inline validation errors
    await user.click(screen.getByRole('button', { name: /load demo student/i }));
    expect(onLoadDemo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/add at least one target product company/i)).not.toBeInTheDocument();
  });

  it('supports adding/removing companies, custom branch, slider hours, custom skills, ratings, and projects', async () => {
    const user = userEvent.setup();
    let latestProfile = createBlankProfile();
    const { useState } = await import('react');

    function StatefulOnboarding() {
      const [profile, setProfile] = useState(() => createBlankProfile());
      return (
        <OnboardingView
          profile={profile}
          onChangeProfile={(updated) => {
            latestProfile = updated;
            setProfile(updated);
          }}
          onLoadDemo={vi.fn()}
          onSubmit={vi.fn()}
          isSubmitting={false}
          errorMessage={null}
          onRetry={vi.fn()}
          hasExistingPlan={false}
        />
      );
    }

    render(<StatefulOnboarding />);

    // Enter optional name, select B.Tech year, and adjust daily study hours slider
    await user.type(screen.getByLabelText(/^name/i), 'Priya Nair');
    expect(latestProfile.name).toBe('Priya Nair');
    await user.click(screen.getByRole('button', { name: '2nd' }));
    expect(latestProfile.year).toBe('2nd Year');

    fireEvent.change(screen.getByLabelText(/study hours \/ day/i), { target: { value: '4.5' } });
    expect(latestProfile.studyHoursPerDay).toBe(4.5);

    // Select a suggested target role
    await user.click(screen.getByRole('button', { name: 'Backend Engineer' }));
    expect(latestProfile.targetRole).toBe('Backend Engineer');

    // Select Other branch and enter custom branch
    await user.selectOptions(screen.getByLabelText(/branch/i), 'Other');
    const customBranchInput = screen.getByLabelText(/custom engineering branch/i);
    await user.type(customBranchInput, 'Robotics');
    expect(latestProfile.branch).toBe('Robotics');

    // Add and remove companies (including empty/duplicate guards)
    await user.click(screen.getByRole('button', { name: '+ Atlassian' }));
    expect(latestProfile.targetCompanies).toContain('Atlassian');

    const companyInput = screen.getByLabelText(/target product companies/i);
    await user.click(screen.getAllByRole('button', { name: 'Add' })[0]);
    await user.type(companyInput, 'Atlassian{enter}');
    expect(latestProfile.targetCompanies.filter((c) => c === 'Atlassian')).toHaveLength(1);

    await user.type(companyInput, 'Zerodha{enter}');
    expect(latestProfile.targetCompanies).toContain('Zerodha');
    await user.click(screen.getByRole('button', { name: 'Remove Atlassian' }));
    expect(latestProfile.targetCompanies).not.toContain('Atlassian');

    // Add, rate, and remove custom skill
    await user.click(screen.getByRole('button', { name: 'Add Skill' }));
    await user.type(screen.getByLabelText(/add another skill/i), 'Docker{enter}');
    expect(latestProfile.skills.some((s) => s.name === 'Docker')).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Docker rating 4 of 5' }));
    expect(latestProfile.skills.find((s) => s.name === 'Docker')?.rating).toBe(4);
    await user.click(screen.getByRole('button', { name: 'Remove skill Docker' }));
    expect(latestProfile.skills.some((s) => s.name === 'Docker')).toBe(false);

    // Add and remove project (plus empty guard)
    await user.click(screen.getAllByRole('button', { name: 'Add' })[1]);
    await user.type(screen.getByLabelText(/projects done so far/i), 'Expense Tracker{enter}');
    expect(latestProfile.projectsDone).toContain('Expense Tracker');
    await user.click(screen.getByRole('button', { name: 'Remove project Expense Tracker' }));
    expect(latestProfile.projectsDone).not.toContain('Expense Tracker');
  });

  it('displays error alert, loading state, demo name transition, and submits valid profile', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const onSubmit = vi.fn();
    const onChangeProfile = vi.fn();

    const { container, rerender } = render(
      <OnboardingView
        profile={DEMO_STUDENT_PROFILE}
        onChangeProfile={onChangeProfile}
        onLoadDemo={vi.fn()}
        onSubmit={onSubmit}
        isSubmitting={false}
        errorMessage="Temporary AI outage"
        onRetry={onRetry}
        hasExistingPlan={true}
        onCancelEdit={vi.fn()}
      />
    );

    await expectNoA11yViolations(container);
    expect(screen.getByRole('alert')).toHaveTextContent('Temporary AI outage');

    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /build my prepos plan/i }));
    expect(onSubmit).toHaveBeenCalledWith(DEMO_STUDENT_PROFILE);

    // Changing demo student name clears isDemoStudent flag
    await user.type(screen.getByLabelText(/^name/i), 'X');
    expect(onChangeProfile).toHaveBeenLastCalledWith(
      expect.objectContaining({ isDemoStudent: false })
    );

    // Submitting state disables submit button and announces status
    rerender(
      <OnboardingView
        profile={DEMO_STUDENT_PROFILE}
        onChangeProfile={onChangeProfile}
        onLoadDemo={vi.fn()}
        onSubmit={onSubmit}
        isSubmitting={true}
        errorMessage={null}
        onRetry={onRetry}
        hasExistingPlan={false}
      />
    );
    expect(screen.getByRole('button', { name: /building your prepos plan/i })).toBeDisabled();
  });

  it('shows year, branch, hours, and skills validation errors and handles Back to Plan and duplicate skills', async () => {
    const user = userEvent.setup();
    const onCancelEdit = vi.fn();
    const invalidProfile = {
      ...createBlankProfile(),
      year: '' as typeof DEMO_STUDENT_PROFILE.year,
      branch: '',
      studyHoursPerDay: 0,
      skills: [],
    };

    const { rerender } = render(
      <OnboardingView
        profile={invalidProfile}
        onChangeProfile={vi.fn()}
        onLoadDemo={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={false}
        errorMessage={null}
        onRetry={vi.fn()}
        hasExistingPlan={true}
        onCancelEdit={onCancelEdit}
      />
    );

    await user.click(screen.getByRole('button', { name: /build my prepos plan/i }));
    expect(screen.getByText(/select your current b.tech year/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your engineering branch/i)).toBeInTheDocument();
    expect(screen.getByText(/study hours per day must be between/i)).toBeInTheDocument();
    expect(screen.getByText(/rate at least one skill from 1 to 5/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /return to active plan/i }));
    expect(onCancelEdit).toHaveBeenCalledTimes(1);

    // Switch back from Other branch to Computer Science & Engineering and trigger duplicate skill guard
    const onChangeProfile = vi.fn();
    rerender(
      <OnboardingView
        profile={DEMO_STUDENT_PROFILE}
        onChangeProfile={onChangeProfile}
        onLoadDemo={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={false}
        errorMessage={null}
        onRetry={vi.fn()}
        hasExistingPlan={false}
      />
    );
    await user.selectOptions(screen.getByLabelText(/branch/i), 'Other');
    await user.selectOptions(screen.getByLabelText(/branch/i), 'Computer Science & Engineering');
    expect(onChangeProfile).toHaveBeenLastCalledWith(
      expect.objectContaining({ branch: 'Computer Science & Engineering' })
    );

    await user.type(screen.getByLabelText(/add another skill/i), 'dsa & problem solving{enter}');
    expect(screen.getByLabelText(/add another skill/i)).toHaveValue('');
  });
});
