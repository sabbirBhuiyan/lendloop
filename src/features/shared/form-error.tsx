/** A form's failure, said where the form is: what broke and what to do. */
export function FormError({ message }: { message: string | null }) {
  return (
    <p role="alert" className="text-error text-sm font-medium empty:hidden">
      {message}
    </p>
  );
}
