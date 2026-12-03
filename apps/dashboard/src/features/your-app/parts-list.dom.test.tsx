// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fixedClock, resolveDemoWorld, type PropertyPageDraft } from '@smartapp/core';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PartsList, type QuickStartStep } from './parts-list';

function demoDraft(): PropertyPageDraft {
  const world = resolveDemoWorld({ pack: 'marketing', clock: fixedClock('2026-12-10T02:00:00Z') });
  const page = world.property_pages[0];
  if (!page) throw new Error('The marketing pack has no page.');
  return page.draft;
}

const steps = (done: boolean): QuickStartStep[] =>
  (['logo', 'style', 'publish'] as const).map((id) => ({ id, label: id, done, onClick: vi.fn() }));

afterEach(cleanup);

describe('Your Smart App parts list (D100)', () => {
  it('shows the 5 groups, picks a part and hides a part with its switch', async () => {
    const onSelect = vi.fn();
    const onToggle = vi.fn();
    render(
      <PartsList
        draft={demoDraft()}
        selected={null}
        quickStart={steps(true)}
        onSelect={onSelect}
        onHover={vi.fn()}
        onToggle={onToggle}
      />,
    );
    for (const group of ['Look', 'Top of page', 'Stays', 'About and rules', 'Sharing']) {
      expect(screen.getByRole('region', { name: group })).toBeInTheDocument();
    }
    await userEvent.click(screen.getByText('Fonts'));
    expect(onSelect).toHaveBeenCalledWith('fonts');
    await userEvent.click(screen.getByRole('switch', { name: 'Show FAQ' }));
    expect(onToggle).toHaveBeenCalledWith('faq', false);
    expect(screen.queryByRole('region', { name: 'Get your page ready' })).toBeNull();
  });

  it('shows the quick start until every step is done', () => {
    render(
      <PartsList
        draft={demoDraft()}
        selected={null}
        quickStart={steps(false)}
        onSelect={vi.fn()}
        onHover={vi.fn()}
        onToggle={vi.fn()}
      />,
    );
    const card = screen.getByRole('region', { name: 'Get your page ready' });
    expect(within(card).getByText('0 of 3 done')).toBeInTheDocument();
  });
});
