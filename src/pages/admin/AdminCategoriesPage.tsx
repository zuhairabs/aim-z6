import { useEffect, useState, useCallback } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown, FolderTree, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { z } from 'zod';
import {
  listClassCategories,
  createClassCategory,
  updateClassCategory,
  deleteClassCategory,
} from '../../services/firestore';
import { extractFriendlyError } from '../../services/firebase/errors';
import { classCategorySchema } from '../../schemas';
import type { ClassCategory } from '../../types';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { Card } from '../../components/ui/card';
import { Input, Textarea } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '../../components/ui/dialog';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from '../../components/ui/alert-dialog';
import { Label, Switch, ActiveStatusLabel, EmptyState, Skeleton } from '../../components/ui/primitives';

type FormValues = z.input<typeof classCategorySchema>;

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState<ClassCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClassCategory | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ClassCategory | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(classCategorySchema),
    defaultValues: { name: '', code: '', description: '', displayOrder: 1, active: true },
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCategories(await listClassCategories(false));
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: '',
      code: '',
      description: '',
      displayOrder: categories.length + 1,
      active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (cat: ClassCategory) => {
    setEditing(cat);
    form.reset({
      name: cat.name,
      code: cat.code,
      description: cat.description || '',
      displayOrder: cat.displayOrder,
      active: cat.active,
    });
    setModalOpen(true);
  };

  const onSubmit = form.handleSubmit(async (raw) => {
    const values = classCategorySchema.parse(raw);
    setSaving(true);
    try {
      const payload = { ...values, code: values.code.toUpperCase() };
      if (editing) {
        await updateClassCategory(editing.id, payload);
        toast.success(`Updated category ${payload.name}.`);
      } else {
        await createClassCategory(payload);
        toast.success(`Created category ${payload.name}.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  });

  const moveOrder = async (index: number, delta: -1 | 1) => {
    const swapIdx = index + delta;
    if (swapIdx < 0 || swapIdx >= categories.length) return;
    const current = categories[index];
    const target = categories[swapIdx];
    try {
      await Promise.all([
        updateClassCategory(current.id, { displayOrder: target.displayOrder }),
        updateClassCategory(target.id, { displayOrder: current.displayOrder }),
      ]);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  };

  const toggleActive = async (cat: ClassCategory) => {
    try {
      await updateClassCategory(cat.id, { active: !cat.active });
      toast.success(`${cat.name} ${cat.active ? 'deactivated' : 'activated'}.`);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteClassCategory(deleteTarget.id);
      toast.success(`Deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  };

  return (
    <PageWrapper
      title="Class Categories"
      description="Dynamically manage class categories (such as IKP, IJP, IBP, Primary, Secondary, and Advance) stored in Firestore."
      actions={
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Category
        </Button>
      }
    >
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          icon={<FolderTree className="h-5 w-5" />}
          title="No class categories configured"
          description="Create your first category or load the default categories via Settings → Demo Dataset."
          action={<Button onClick={openCreate}>Add Category</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#D1C3B5] bg-[#EEE5DA]/60 text-xs font-medium text-[#584640]">
                <tr>
                  <th className="px-4 py-3 w-24">Order</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E0D8]">
                {categories.map((cat, idx) => (
                  <tr key={cat.id} className="hover:bg-[#FBF8F5]">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 tabular-nums text-xs">
                        <span className="w-5 text-[#6E655F]">{cat.displayOrder}</span>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveOrder(idx, -1)}
                          className="rounded p-1 hover:bg-[#EEE5DA] disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === categories.length - 1}
                          onClick={() => moveOrder(idx, 1)}
                          className="rounded p-1 hover:bg-[#EEE5DA] disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#302A27]">{cat.name}</td>
                    <td className="px-4 py-3 text-xs font-medium text-[#314F6A] tabular-nums">
                      {cat.code}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#6E655F] max-w-md truncate">
                      {cat.description || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleActive(cat)}
                        className="cursor-pointer"
                        title="Toggle active status"
                      >
                        <ActiveStatusLabel active={cat.active} />
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Button size="icon" variant="ghost" onClick={() => openEdit(cat)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-[#EE6166] hover:bg-red-50"
                        onClick={() => setDeleteTarget(cat)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Category' : 'Add Class Category'}</DialogTitle>
            <DialogDescription>
              Categories dynamically populate class, catalogue, and request dropdowns.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <form id="cat-form" onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="cat-name">Category Name *</Label>
                <Input id="cat-name" placeholder="e.g., IKP, Primary, Advance" {...form.register('name')} />
                {form.formState.errors.name && (
                  <p className="text-xs text-[#DC4F54]">{form.formState.errors.name.message}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cat-code">Code *</Label>
                  <Input id="cat-code" placeholder="IKP" {...form.register('code')} />
                  {form.formState.errors.code && (
                    <p className="text-xs text-[#DC4F54]">{form.formState.errors.code.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cat-order">Display Order *</Label>
                  <Input
                    id="cat-order"
                    type="number"
                    min={0}
                    className="tabular-nums"
                    {...form.register('displayOrder')}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cat-desc">Description</Label>
                <Textarea id="cat-desc" {...form.register('description')} />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] px-3 py-2.5">
                <Label htmlFor="cat-active" className="cursor-pointer">Active</Label>
                <Controller
                  control={form.control}
                  name="active"
                  render={({ field }) => (
                    <Switch id="cat-active" checked={field.value} onCheckedChange={field.onChange} />
                  )}
                />
              </div>
            </form>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="cat-form" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Save Changes' : 'Create Category'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete category?</AlertDialogTitle>
            <AlertDialogDescription>
              Deleting <strong>{deleteTarget?.name}</strong> is irreversible. Consider deactivating
              it if existing classes reference this category.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageWrapper>
  );
}
