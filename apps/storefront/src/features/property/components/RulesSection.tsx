import type { PropertyView } from '@smartapp/core';
import { InfoList } from '@smartapp/ui/compositions/info-list';
import { ListChecksIcon } from 'lucide-react';

import { stayPolicyRows } from '../policy-rows';

export interface RulesSectionProps {
  readonly property: PropertyView['property'];
  readonly houseRules: PropertyView['house_rules'];
}

/**
 * Rules and policies (part 10): check-in/out times, plain-word cancellation preset, house rules,
 * and guest ID requirement when enabled.
 */
export function RulesSection({ property, houseRules }: RulesSectionProps) {
  return (
    <section
      id="rules"
      aria-labelledby="rules-heading"
      data-slot="rules-section"
      className="scroll-mt-32 space-y-4 lg:scroll-mt-24"
    >
      <h2 id="rules-heading" className="font-heading text-xl font-semibold tracking-tight">
        Rules and policies
      </h2>

      <div className="grid gap-4 md:grid-cols-2">
        <InfoList wrap rows={stayPolicyRows(property)} className="self-start rounded-2xl" />

        <div className="space-y-3 rounded-2xl border border-border bg-card p-5 text-card-foreground">
          <div className="flex items-center gap-2">
            <ListChecksIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-[var(--card-link,var(--property-10-text))]"
            />
            <h3 className="font-heading text-base font-semibold">House rules</h3>
          </div>
          {houseRules.length > 0 ? (
            <ul className="space-y-2 text-sm text-muted-foreground">
              {houseRules.map((rule) => (
                <li key={rule.id} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/60"
                  />
                  <span>{rule.body}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Follow standard building rules and keep noise low at night.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
