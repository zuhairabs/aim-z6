import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Archive, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  listHelpGuides,
  createHelpGuide,
  updateHelpGuide,
  deleteHelpGuide,
  listFaqs,
  createFaq,
  updateFaq,
  deleteFaq,
  listAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
} from '../../services/firestore';
import { extractFriendlyError } from '../../services/firebase/errors';
import type { Announcement, FaqItem, HelpGuide, StoredFileMeta } from '../../types';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { CloudinarySingleUploader } from '../../components/forms/CloudinaryUploader';
import { Card } from '../../components/ui/card';
import { Input, Textarea } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '../../components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '../../components/ui/dialog';
import {
  Label,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  ActiveStatusLabel,
  Skeleton,
} from '../../components/ui/primitives';

const GUIDE_CATEGORIES = [
  'Getting Started',
  'How to Request a Syllabus',
  'How to Track Requests',
  'How to Access Issued Syllabuses',
  'General',
];

export function AdminHelpPage() {
  const [guides, setGuides] = useState<HelpGuide[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Guide Modal
  const [guideOpen, setGuideOpen] = useState(false);
  const [editGuide, setEditGuide] = useState<HelpGuide | null>(null);
  const [gTitle, setGTitle] = useState('');
  const [gCat, setGCat] = useState(GUIDE_CATEGORIES[0]);
  const [gSummary, setGSummary] = useState('');
  const [gContent, setGContent] = useState('');
  const [gOrder, setGOrder] = useState(1);
  const [gPublished, setGPublished] = useState(true);
  const [gImage, setGImage] = useState<StoredFileMeta | null>(null);
  const [gAttachment, setGAttachment] = useState<StoredFileMeta | null>(null);

  // FAQ Modal
  const [faqOpen, setFaqOpen] = useState(false);
  const [editFaq, setEditFaq] = useState<FaqItem | null>(null);
  const [fQuestion, setFQuestion] = useState('');
  const [fAnswer, setFAnswer] = useState('');
  const [fCat, setFCat] = useState('Requests');
  const [fOrder, setFOrder] = useState(1);
  const [fPublished, setFPublished] = useState(true);

  // Announcement Modal
  const [annOpen, setAnnOpen] = useState(false);
  const [editAnn, setEditAnn] = useState<Announcement | null>(null);
  const [aTitle, setATitle] = useState('');
  const [aMessage, setAMessage] = useState('');
  const [aPriority, setAPriority] = useState<'normal' | 'important'>('normal');
  const [aPublished, setAPublished] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [g, f, a] = await Promise.all([
        listHelpGuides(false),
        listFaqs(false),
        listAnnouncements(false),
      ]);
      setGuides(g);
      setFaqs(f);
      setAnnouncements(a);
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveGuide = async () => {
    if (gTitle.trim().length < 2 || gContent.trim().length < 5) {
      toast.error('Enter a guide title and content.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: gTitle.trim(),
        category: gCat,
        summary: gSummary.trim(),
        content: gContent.trim(),
        displayOrder: Number(gOrder) || 1,
        published: gPublished,
        archived: editGuide?.archived ?? false,
        image: gImage,
        attachment: gAttachment,
      };
      if (editGuide) await updateHelpGuide(editGuide.id, payload);
      else await createHelpGuide(payload);
      toast.success(editGuide ? 'Guide updated.' : 'Guide created.');
      setGuideOpen(false);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const saveFaq = async () => {
    if (fQuestion.trim().length < 4 || fAnswer.trim().length < 2) {
      toast.error('Enter both question and answer.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        question: fQuestion.trim(),
        answer: fAnswer.trim(),
        category: fCat.trim() || 'General',
        displayOrder: Number(fOrder) || 1,
        published: fPublished,
      };
      if (editFaq) await updateFaq(editFaq.id, payload);
      else await createFaq(payload);
      toast.success(editFaq ? 'FAQ updated.' : 'FAQ added.');
      setFaqOpen(false);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const saveAnn = async () => {
    if (aTitle.trim().length < 2 || aMessage.trim().length < 2) {
      toast.error('Enter announcement title and message.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: aTitle.trim(),
        message: aMessage.trim(),
        priority: aPriority,
        published: aPublished,
      };
      if (editAnn) await updateAnnouncement(editAnn.id, payload);
      else await createAnnouncement(payload);
      toast.success(editAnn ? 'Announcement updated.' : 'Announcement published.');
      setAnnOpen(false);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageWrapper
      title="Help, FAQ & Announcements"
      description="Manage member-facing Help Centre guides, FAQs, and dashboard announcements."
    >
      <Tabs defaultValue="guides">
        <TabsList>
          <TabsTrigger value="guides">Help Guides ({guides.length})</TabsTrigger>
          <TabsTrigger value="faqs">FAQs ({faqs.length})</TabsTrigger>
          <TabsTrigger value="announcements">Announcements ({announcements.length})</TabsTrigger>
        </TabsList>

        {/* Guides Tab */}
        <TabsContent value="guides" className="space-y-4">
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => {
                setEditGuide(null);
                setGTitle('');
                setGCat(GUIDE_CATEGORIES[0]);
                setGSummary('');
                setGContent('');
                setGOrder(guides.length + 1);
                setGPublished(true);
                setGImage(null);
                setGAttachment(null);
                setGuideOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Guide
            </Button>
          </div>
          {loading ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            <Card className="overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D1C3B5] bg-[#EEE5DA]/60 text-[#584640]">
                  <tr>
                    <th className="px-4 py-3 w-16">Order</th>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E0D8]">
                  {guides.map((g) => (
                    <tr key={g.id} className="hover:bg-[#FBF8F5]">
                      <td className="px-4 py-3 tabular-nums text-[#6E655F]">{g.displayOrder}</td>
                      <td className="px-4 py-3 font-medium text-[#302A27]">{g.title}</td>
                      <td className="px-4 py-3 text-[#6E655F]">{g.category}</td>
                      <td className="px-4 py-3">
                        <ActiveStatusLabel
                          active={g.published && !g.archived}
                          activeText="Published"
                          inactiveText={g.archived ? 'Archived' : 'Draft'}
                        />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setEditGuide(g);
                            setGTitle(g.title);
                            setGCat(g.category);
                            setGSummary(g.summary || '');
                            setGContent(g.content);
                            setGOrder(g.displayOrder);
                            setGPublished(g.published);
                            setGImage(g.image ?? null);
                            setGAttachment(g.attachment ?? null);
                            setGuideOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            updateHelpGuide(g.id, { archived: !g.archived }).then(load)
                          }
                          title="Archive / Restore"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-[#EE6166] hover:bg-red-50"
                          onClick={() => deleteHelpGuide(g.id).then(load)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {guides.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[#807873]">
                        No help guides yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </Card>
          )}
        </TabsContent>

        {/* FAQs Tab */}
        <TabsContent value="faqs" className="space-y-4">
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => {
                setEditFaq(null);
                setFQuestion('');
                setFAnswer('');
                setFCat('Requests');
                setFOrder(faqs.length + 1);
                setFPublished(true);
                setFaqOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add FAQ
            </Button>
          </div>
          <Card className="overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D1C3B5] bg-[#EEE5DA]/60 text-[#584640]">
                <tr>
                  <th className="px-4 py-3 w-16">Order</th>
                  <th className="px-4 py-3">Question</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E0D8]">
                {faqs.map((f) => (
                  <tr key={f.id} className="hover:bg-[#FBF8F5]">
                    <td className="px-4 py-3 tabular-nums text-[#6E655F]">{f.displayOrder}</td>
                    <td className="px-4 py-3 font-medium text-[#302A27]">{f.question}</td>
                    <td className="px-4 py-3 text-[#6E655F]">{f.category}</td>
                    <td className="px-4 py-3">
                      <ActiveStatusLabel
                        active={f.published}
                        activeText="Published"
                        inactiveText="Hidden"
                      />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setEditFaq(f);
                          setFQuestion(f.question);
                          setFAnswer(f.answer);
                          setFCat(f.category);
                          setFOrder(f.displayOrder);
                          setFPublished(f.published);
                          setFaqOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-[#EE6166] hover:bg-red-50"
                        onClick={() => deleteFaq(f.id).then(load)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
                {faqs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#807873]">
                      No FAQs yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        {/* Announcements Tab */}
        <TabsContent value="announcements" className="space-y-4">
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => {
                setEditAnn(null);
                setATitle('');
                setAMessage('');
                setAPriority('normal');
                setAPublished(true);
                setAnnOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Announcement
            </Button>
          </div>
          <Card className="overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D1C3B5] bg-[#EEE5DA]/60 text-[#584640]">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E0D8]">
                {announcements.map((a) => (
                  <tr key={a.id} className="hover:bg-[#FBF8F5]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#302A27]">{a.title}</p>
                      <p className="text-[#6E655F] line-clamp-1">{a.message}</p>
                    </td>
                    <td className="px-4 py-3 capitalize text-[#584640]">{a.priority}</td>
                    <td className="px-4 py-3">
                      <ActiveStatusLabel
                        active={a.published}
                        activeText="Published"
                        inactiveText="Hidden"
                      />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setEditAnn(a);
                          setATitle(a.title);
                          setAMessage(a.message);
                          setAPriority(a.priority);
                          setAPublished(a.published);
                          setAnnOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-[#EE6166] hover:bg-red-50"
                        onClick={() => deleteAnnouncement(a.id).then(load)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
                {announcements.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-[#807873]">
                      No announcements yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Guide Dialog */}
      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>{editGuide ? 'Edit Help Guide' : 'Add Help Guide'}</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Title *</Label>
                <Input value={gTitle} onChange={(e) => setGTitle(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Order</Label>
                <Input
                  type="number"
                  min={0}
                  value={gOrder}
                  onChange={(e) => setGOrder(Number(e.target.value))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={gCat} onValueChange={setGCat}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {GUIDE_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Short Summary</Label>
              <Input value={gSummary} onChange={(e) => setGSummary(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Content *</Label>
              <Textarea
                value={gContent}
                onChange={(e) => setGContent(e.target.value)}
                className="min-h-[140px]"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <CloudinarySingleUploader
                label="Optional Image"
                folder="/help"
                kind="image"
                value={gImage}
                onChange={setGImage}
              />
              <CloudinarySingleUploader
                label="Optional PDF Attachment"
                folder="/help"
                kind="pdf"
                value={gAttachment}
                onChange={setGAttachment}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] px-3 py-2.5">
              <Label>Published</Label>
              <Switch checked={gPublished} onCheckedChange={setGPublished} />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGuideOpen(false)}>Cancel</Button>
            <Button onClick={saveGuide} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Guide
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* FAQ Dialog */}
      <Dialog open={faqOpen} onOpenChange={setFaqOpen}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>{editFaq ? 'Edit FAQ' : 'Add FAQ'}</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div className="space-y-1.5">
              <Label>Question *</Label>
              <Input value={fQuestion} onChange={(e) => setFQuestion(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Answer *</Label>
              <Textarea value={fAnswer} onChange={(e) => setFAnswer(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Input value={fCat} onChange={(e) => setFCat(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Order</Label>
                <Input
                  type="number"
                  min={0}
                  value={fOrder}
                  onChange={(e) => setFOrder(Number(e.target.value))}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] px-3 py-2.5">
              <Label>Published</Label>
              <Switch checked={fPublished} onCheckedChange={setFPublished} />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFaqOpen(false)}>Cancel</Button>
            <Button onClick={saveFaq} disabled={saving}>Save FAQ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Announcement Dialog */}
      <Dialog open={annOpen} onOpenChange={setAnnOpen}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>{editAnn ? 'Edit Announcement' : 'Add Announcement'}</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input value={aTitle} onChange={(e) => setATitle(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Message *</Label>
              <Textarea value={aMessage} onChange={(e) => setAMessage(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={aPriority} onValueChange={(v) => setAPriority(v as typeof aPriority)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="important">Important (Highlighted)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] px-3 py-2.5">
              <Label>Published</Label>
              <Switch checked={aPublished} onCheckedChange={setAPublished} />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAnnOpen(false)}>Cancel</Button>
            <Button onClick={saveAnn} disabled={saving}>Save Announcement</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageWrapper>
  );
}
