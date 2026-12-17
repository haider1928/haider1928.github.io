import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const input = "h-10 w-full rounded-md border border-input bg-card px-3 text-sm";
const button =
  "h-10 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";
const message = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong.";

export function StatusChangeDialog({
  label,
  current,
  options,
  onConfirm,
}: {
  label: string;
  current: string;
  options: string[];
  onConfirm: (next: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState(current);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setNext(current);
  }, [current, open]);

  async function confirm() {
    setSaving(true);
    try {
      await onConfirm(next);
      setOpen(false);
    } catch (error) {
      toast.error(message(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="h-9 rounded-md border border-input px-3 text-xs font-semibold hover:bg-secondary"
        onClick={() => setOpen(true)}
      >
        Change {label.toLowerCase()}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm {label.toLowerCase()} change</DialogTitle>
            <DialogDescription>
              Change status from <span className="font-medium">{current}</span> to the selected
              value?
            </DialogDescription>
          </DialogHeader>
          <label className="grid gap-1.5 text-sm font-medium">
            New {label.toLowerCase()} status
            <select
              className={input}
              value={next}
              onChange={(event) => setNext(event.target.value)}
            >
              {options.map((option) => (
                <option key={option} value={option}>
                  {option.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <button type="button" className="h-10 rounded-md border border-input px-4 text-sm">
                Cancel
              </button>
            </DialogClose>
            <button
              type="button"
              className={button}
              disabled={saving || next === current}
              onClick={() => void confirm()}
            >
              {saving ? "Saving…" : "Confirm status"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
