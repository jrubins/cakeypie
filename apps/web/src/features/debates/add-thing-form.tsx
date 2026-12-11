import { AddThingWithVoteSchema, type AddThingWithVote, type Side } from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface AddThingFormProps {
  sideA: string;
  sideB: string;
  onSubmit: (values: AddThingWithVote) => Promise<unknown>;
}

/** Adds something to a debate: its name, then a button per side that submits the vote too. */
export function AddThingForm({ sideA, sideB, onSubmit }: AddThingFormProps) {
  const form = useForm({
    defaultValues: { name: '', side: 'a' as Side },
    validators: { onSubmit: AddThingWithVoteSchema },
    onSubmit: async ({ value, formApi }) => {
      await onSubmit(AddThingWithVoteSchema.parse(value));
      formApi.reset();
    },
  });
  const submitAs = (side: Side) => {
    form.setFieldValue('side', side);
    void form.handleSubmit();
  };

  return (
    <form
      className="bg-card space-y-3 rounded-xl border p-4"
      noValidate
      onSubmit={(event) => {
        // Enter in the name field doesn't pick a side: the buttons do.
        event.preventDefault();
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
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(isSubmitting) => (
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              disabled={isSubmitting}
              onClick={() => submitAs('a')}
              className="bg-side-a text-side-a-foreground hover:bg-side-a/90 h-11"
            >
              It&rsquo;s {sideA}
            </Button>
            <Button
              type="button"
              disabled={isSubmitting}
              onClick={() => submitAs('b')}
              className="bg-side-b text-side-b-foreground hover:bg-side-b/90 h-11"
            >
              It&rsquo;s {sideB}
            </Button>
          </div>
        )}
      </form.Subscribe>
    </form>
  );
}
