import type { FieldNow } from '../lib/geo';

const names = (fields: { name: string }[]) => fields.map((f) => f.name).join(', ');

// The "Field now" text of a machine for tables and detail rows. `live`
// is the shorter form of the live map list ("In North field").
export default function FieldNowText({ value, live = false }: { value: FieldNow; live?: boolean }) {
  switch (value.kind) {
    case 'no_position':
      return <span className="text-muted">No position yet</span>;
    case 'unknown':
      return (
        <span className="text-muted">
          Unknown, last {value.lastFields.length ? `in ${names(value.lastFields)}` : 'outside fields'}
        </span>
      );
    case 'in':
      return value.fields.length ? (
        <>{live ? `In ${names(value.fields)}` : names(value.fields)}</>
      ) : (
        <span className="text-muted">Outside fields</span>
      );
  }
}
