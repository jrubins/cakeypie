import { AddThingFormSchema, leanLabel, type AddThingValues, type Lean } from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LeanSlider } from './lean-slider';

interface AddThingFormProps {
  sideA: string;
  sideB: string;
  onSubmit: (values: AddThingValues) => Promise<unknown>;
}

/** Nobody has voted on a thing that's still being added. */
const NO_VOTES: Record<Lean, number> = {
  definitely_a: 0,
  mostly_a: 0,
  undecided: 0,
  mostly_b: 0,
  definitely_b: 0,
};

/**
 * Adds something to a debate: its name, and where the adder puts it on the same five-step
 * slider everyone votes on (or nowhere, to add it without voting).
 */
export function AddThingForm({ sideA, sideB, onSubmit }: AddThingFormProps) {
  const defaultValues: AddThingValues = { name: '', lean: null };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: AddThingFormSchema },
    onSubmit: async ({ value, formApi }) => {
      await onSubmit(AddThingFormSchema.parse(value));
      formApi.reset();
    },
  });

  return (
    <form
      className="bg-card space-y-4 rounded-xl border p-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="name">
        {(field) => {
          const error = field.state.meta.errors[0]?.message;
          return (
            <div className="space-y-2">
              <Label htmlFor="thing-name">
                Add something: is it {sideA} or {sideB}?
              </Label>
              <Input
                id="thing-name"
                name={field.name}
                placeholder="e.g. Jaffa Cake"
                autoComplete="off"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'thing-name-error' : undefined}
                className="h-11"
              />
              {error ? (
                <p id="thing-name-error" className="text-destructive text-sm">
                  {error}
                </p>
              ) : null}
            </div>
          );
        }}
      </form.Field>
      <form.Subscribe selector={(state) => state.values.name}>
        {(name) => (
          <form.Field name="lean">
            {(field) => (
              <LeanSlider
                thingName={name.trim() || 'New thing'}
                sideA={sideA}
                sideB={sideB}
                lean={field.state.value}
                leanVotes={NO_VOTES}
                onChange={field.handleChange}
              />
            )}
          </form.Field>
        )}
      </form.Subscribe>
      <form.Subscribe selector={(state) => [state.isSubmitting, state.values.lean] as const}>
        {([isSubmitting, lean]) => (
          <Button type="submit" disabled={isSubmitting} className="h-11 w-full">
            {lean ? `Add as ${leanLabel(lean, sideA, sideB)}` : 'Add without voting'}
          </Button>
        )}
      </form.Subscribe>
    </form>
  );
}
