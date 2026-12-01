import { SelectField } from "./EngagementFields";
export type CatalogOptions = {id: string; title: string; serviceId: string}[];
type Reference = {id: string; version: 1};
export function SpecificationPicker({options, service, value, change}: {
  options: CatalogOptions; service: string | null; value?: Reference; change: (value: Reference | undefined) => void;
}) {
  return <SelectField label="Workflow specification" value={value?.id ?? ""}
    choices={[{value: "", label: "No specification selected"}, ...options.filter(spec => spec.serviceId === service)
      .map(spec => ({value: spec.id, label: spec.title}))]}
    onChange={id => change(id ? {id, version: 1} : undefined)} />;
}
