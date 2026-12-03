// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { useState } from 'react';
import { calendarDate, centavos, quoteStay } from '@smartapp/core';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AppSheet } from './app-sheet';
import { InlineStepper } from './inline-stepper';
import { SaveBar } from './save-bar';
import { SegmentedControl } from './segmented-control';
import { ShareSheet } from './share-sheet';
import { StayCalendar, type StayDates } from './stay-calendar';
import { StayPriceSummary, payNowText } from './stay-price-summary';

// jsdom has no layout or media queries; the components only need these to exist.
beforeAll(() => {
  window.matchMedia ??= vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(cleanup);

describe('SegmentedControl', () => {
  it('picks an option with a tap', async () => {
    const onValueChange = vi.fn();
    render(
      <SegmentedControl
        aria-label="Preview size"
        value="phone"
        onValueChange={onValueChange}
        options={[
          { value: 'phone', label: 'Phone' },
          { value: 'laptop', label: 'Laptop' },
        ]}
      />,
    );
    await userEvent.click(screen.getByText('Laptop'));
    expect(onValueChange).toHaveBeenCalledWith('laptop');
  });
});

describe('InlineStepper', () => {
  function Guests() {
    const [value, setValue] = useState(2);
    return <InlineStepper label="Guests" value={value} onValueChange={setValue} min={1} max={3} />;
  }

  it('counts up and down and stops at its limits', async () => {
    render(<Guests />);
    const more = screen.getByRole('button', { name: 'More guests' });
    await userEvent.click(more);
    expect(more).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Fewer guests' }));
    await userEvent.click(screen.getByRole('button', { name: 'Fewer guests' }));
    expect(screen.getByRole('button', { name: 'Fewer guests' })).toBeDisabled();
  });
});

describe('SaveBar', () => {
  it('shows Save only with unsaved changes', async () => {
    const onSave = vi.fn();
    const { rerender } = render(
      <SaveBar dirty={false} state="idle" onSave={onSave} onDiscard={vi.fn()} />,
    );
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    rerender(<SaveBar dirty state="idle" onSave={onSave} onDiscard={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});

describe('AppSheet', () => {
  it('opens with its title and closes with Close', async () => {
    const onOpenChange = vi.fn();
    render(
      <AppSheet open onOpenChange={onOpenChange} title="Pick your dates">
        <p>Calendar here</p>
      </AppSheet>,
    );
    expect(await screen.findByRole('dialog', { name: 'Pick your dates' })).toBeInTheDocument();
    expect(screen.getByText('Calendar here')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(false);
  });
});

describe('ShareSheet', () => {
  it('shows the link, Copy link and Save QR picture', async () => {
    render(
      <ShareSheet
        open
        onOpenChange={vi.fn()}
        url="https://smartapp.webserbisyo.com/ulap-suites"
        title="Share Ulap Suites"
        shareTitle="Ulap Suites"
        shareText="Book direct"
        qrFileName="ulap-suites-qr"
      />,
    );
    expect(await screen.findByRole('dialog', { name: 'Share Ulap Suites' })).toBeInTheDocument();
    expect(screen.getByText('smartapp.webserbisyo.com/ulap-suites')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copy link/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save QR picture' })).toBeInTheDocument();
  });
});

describe('StayCalendar', () => {
  function Calendar() {
    const [dates, setDates] = useState<StayDates>({ checkIn: null, checkOut: null });
    return (
      <StayCalendar
        value={dates}
        onChange={setDates}
        today={calendarDate('2026-12-10')}
        takenNights={[calendarDate('2026-12-17')]}
        minNights={1}
        months={1}
      />
    );
  }

  it('explains a taken night instead of ignoring the tap', async () => {
    render(<Calendar />);
    await userEvent.click(screen.getByRole('button', { name: /December 17/ }));
    expect(await screen.findByText(/That night is taken/)).toBeInTheDocument();
  });
});

describe('StayPriceSummary', () => {
  it('shows the nights, the fee and what to pay now', () => {
    const quote = quoteStay({
      terms: {
        base_nightly_centavos: centavos(260_000),
        base_guests: 2,
        min_nights: 1,
        max_nights: 14,
        weekly_discount_percent: 10,
        monthly_discount_percent: 20,
        down_payment_percent: 30,
        down_payment_kind: 'percent',
        down_payment_centavos: null,
        advance_notice_days: 0,
        booking_window_days: 365,
        max_guests: 4,
      },
      weekdayRates: [],
      rateOverrides: [],
      fees: [
        {
          code: 'cleaning',
          label: 'Cleaning fee',
          amount_centavos: centavos(50_000),
          basis: 'per_stay',
          is_active: true,
          sort_order: 0,
        },
      ],
      checkIn: calendarDate('2026-12-15'),
      checkOut: calendarDate('2026-12-17'),
      adults: 2,
      children: 0,
      today: calendarDate('2026-12-10'),
    });
    if (!quote.ok) throw new Error('The quote failed.');
    render(<StayPriceSummary quote={quote.data} />);
    expect(screen.getByText('Cleaning fee')).toBeInTheDocument();
    expect(screen.getByText(payNowText(quote.data))).toBeInTheDocument();
  });
});
