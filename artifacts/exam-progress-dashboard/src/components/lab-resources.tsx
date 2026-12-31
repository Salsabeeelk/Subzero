import { useState, type FormEvent } from 'react';
import { ExternalLink, FlaskConical, Plus, Trash2 } from 'lucide-react';
import { AnimatedModal, Button, Field, Input } from '@/components/motion-ui';
import { safeLabUrl, type LabResource } from '@/lib/lab-resources';

export function LabResources({ resources, onChange }: {
  resources: LabResource[];
  onChange: (resources: LabResource[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<LabResource | null>(null);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  const add = (event: FormEvent) => {
    event.preventDefault();
    const validUrl = safeLabUrl(url);
    if (!name.trim() || !validUrl) {
      setError('Enter a name and a full http or https URL.');
      return;
    }
    if (resources.some((resource) => resource.url === validUrl)) {
      setError('This lab link is already in your list.');
      return;
    }
    onChange([...resources, { id: crypto.randomUUID(), name: name.trim().slice(0, 100), url: validUrl }]);
    setAdding(false);
  };

  return <section className="mb-6" aria-label="Virtual lab links">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Lab portals</h2>
      <Button variant="secondary" onClick={() => { setName(''); setUrl(''); setError(''); setAdding(true); }}>
        <Plus size={15} /> Add lab
      </Button>
    </div>
    {resources.length === 0 && <p className="card-surface rounded-2xl p-5 text-sm text-muted-foreground">No lab portals added yet.</p>}
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {resources.map((resource) => <div key={resource.id} className="card-surface flex items-start gap-3 rounded-2xl p-4">
        <FlaskConical size={19} className="mt-1 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <a href={resource.url} target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex items-center gap-1.5 break-words font-semibold text-foreground hover:underline">
            {resource.name} <ExternalLink size={13} className="shrink-0" />
          </a>
          <p className="mt-1 break-all text-xs text-muted-foreground">{resource.url}</p>
        </div>
        <button type="button" className="focus-ring rounded-lg p-2 text-muted-foreground hover:text-destructive" aria-label={`Remove ${resource.name}`} onClick={() => setRemoving(resource)}><Trash2 size={16} /></button>
      </div>)}
    </div>
    <AnimatedModal open={adding} title="Add a lab portal" onClose={() => setAdding(false)}>
      <form className="grid gap-4" onSubmit={add}>
        <Field label="Lab name"><Input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Physics lab" /></Field>
        <Field label="Website URL"><Input required type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com" /></Field>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit">Save lab</Button>
      </form>
    </AnimatedModal>
    <AnimatedModal open={!!removing} title="Remove lab portal?" onClose={() => setRemoving(null)}>
      <p className="mb-4 text-sm text-muted-foreground">Remove {removing?.name} from your lab links?</p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={() => setRemoving(null)}>Cancel</Button>
        <Button variant="danger" onClick={() => { onChange(resources.filter((item) => item.id !== removing?.id)); setRemoving(null); }}>Remove</Button>
      </div>
    </AnimatedModal>
  </section>;
}
