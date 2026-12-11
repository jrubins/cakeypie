import { CreateDebateSchema, type CreateDebate } from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface StartDebateFormProps {
  onSubmit: (values: CreateDebate) => Promise<unknown>;
}

const fields = [
  { name: 'sideA', label: 'First side', placeholder: 'e.g. Hot dog' },
  { name: 'sideB', label: 'Second side', placeholder: 'e.g. Sandwich' },
] as const;

/** Starts a debate between two sides. Validates with the same schema the API uses. */
export function StartDebateForm({ onSubmit }: StartDebateFormProps) {
  const form = useForm({
    defaultValues: { sideA: '', sideB: '' },
    validators: { onSubmit: CreateDebateSchema },
    onSubmit: async ({ value, formApi }) => {
      await onSubmit(CreateDebateSchema.parse(value));
      formApi.reset();
    },
  });

  return (
    <form
      className="flex flex-wrap items-start gap-3"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      {fields.map(({ name, label, placeholder }, index) => (
        <form.Field key={name} name={name}>
          {(field) => {
            const error = field.state.meta.errors[0]?.message;
            const id = `debate-${name}`;
            return (
              <div className="flex min-w-36 flex-1 items-start gap-3">
                {index === 1 ? (
                  <span aria-hidden="true" className="text-muted-foreground mt-8 text-sm">
                    vs
                  </span>
                ) : null}
                <div className="flex-1 space-y-2">
                  <Label htmlFor={id}>{label}</Label>
                  <Input
                    id={id}
                    name={name}
                    placeholder={placeholder}
                    autoComplete="off"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className="h-11"
                  />
                  {error ? (
                    <p id={`${id}-error`} className="text-destructive text-sm">
                      {error}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          }}
        </form.Field>
      ))}
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(isSubmitting) => (
          <Button type="submit" disabled={isSubmitting} className="mt-7 h-11 w-full sm:w-auto">
            {isSubmitting ? 'Starting…' : 'Start debate'}
          </Button>
        )}
      </form.Subscribe>
    </form>
  );
}
