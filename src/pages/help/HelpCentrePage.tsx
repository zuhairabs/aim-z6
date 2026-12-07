import { useEffect, useState, useMemo } from 'react';
import { BookOpen, Mail, Phone, Clock, FileText, Bell } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { listHelpGuides, listFaqs } from '../../services/firestore';
import { extractFriendlyError } from '../../services/firebase/errors';
import { ASSETS } from '../../constants/assets';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { PdfPreviewDialog } from '../../components/common/PdfPreviewDialog';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import { SearchBar } from '../../components/ui/search-bar';
import { Button } from '../../components/ui/button';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
  EmptyState,
  Skeleton,
} from '../../components/ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '../../components/ui/dialog';
import type { FaqItem, HelpGuide, StoredFileMeta } from '../../types';

export function HelpCentrePage() {
  const { settings } = useAuth();
  const [guides, setGuides] = useState<HelpGuide[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeGuide, setActiveGuide] = useState<HelpGuide | null>(null);
  const [previewFile, setPreviewFile] = useState<StoredFileMeta | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([listHelpGuides(true), listFaqs(true)])
      .then(([g, f]) => {
        setGuides(g);
        setFaqs(f);
      })
      .catch((err) => toast.error(extractFriendlyError(err)))
      .finally(() => setLoading(false));
  }, []);

  const filteredGuides = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return guides;
    return guides.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        g.content.toLowerCase().includes(q),
    );
  }, [guides, search]);

  const filteredFaqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return faqs;
    return faqs.filter(
      (f) =>
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q),
    );
  }, [faqs, search]);

  return (
    <PageWrapper
      title="Help Centre & FAQ"
      description="Guides on requesting syllabuses, tracking status timelines, and accessing issued documents."
    >
      <Card variant="dashed" className="p-4">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search help guides and frequently asked questions…"
          className="max-w-xl"
        />
      </Card>

      {/* Help Guides (Hidayat Library LargeCategoryItem Dashed Style) */}
      <section className="space-y-3.5">
        <h2 className="font-serif text-xl font-bold text-[#7E655D]">Help Guides</h2>
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-40 w-full rounded-2xl" />
          </div>
        ) : filteredGuides.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title="No help guides published yet"
            description="Administrators can publish step-by-step guides in Help & FAQ Management."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGuides.map((guide) => (
              <Card
                key={guide.id}
                variant="dashed"
                className="flex flex-col justify-between p-5"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="rounded-sm bg-[#7E655D] px-2 py-0.5 text-[10px] font-medium text-white">
                      {guide.category}
                    </span>
                    <img
                      src={ASSETS.bookIcon}
                      alt=""
                      aria-hidden="true"
                      className="h-9 w-9 shrink-0"
                    />
                  </div>
                  <h3 className="font-serif text-base font-bold text-[#7E655D]">
                    {guide.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#6E655F] line-clamp-3">
                    {guide.summary || guide.content}
                  </p>
                </div>
                <div className="mt-4 pt-2">
                  <Button size="sm" variant="soft" onClick={() => setActiveGuide(guide)}>
                    Read Guide
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* FAQs */}
      <Card>
        <CardHeader>
          <CardTitle>Frequently Asked Questions</CardTitle>
          <CardDescription>Quick answers to common syllabus lifecycle questions</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-32 w-full" />
          ) : filteredFaqs.length === 0 ? (
            <p className="py-4 text-sm text-[#6E655F]">No matching FAQs found.</p>
          ) : (
            <Accordion type="single" collapsible className="w-full">
              {filteredFaqs.map((faq) => (
                <AccordionItem key={faq.id} value={faq.id}>
                  <AccordionTrigger>
                    <span>
                      {faq.question}
                      <span className="ml-2 text-xs font-normal text-[#807873]">
                        &middot; {faq.category}
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="whitespace-pre-wrap">{faq.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          )}
        </CardContent>
      </Card>

      {/* Support Information (Hidayat Library SupportBanner Style) */}
      <Card variant="tinted">
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#314F6A] shadow-sm">
              <Bell className="h-5 w-5 text-[#F6C582]" />
            </span>
            <div>
              <h3 className="font-serif text-lg font-bold text-[#7E655D]">
                Need Additional Support?
              </h3>
              <p className="mt-0.5 text-xs text-[#584640]">
                Contact the {settings.organizationName} syllabus administration desk.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-[#584640]">
            {settings.supportEmail && (
              <a
                href={`mailto:${settings.supportEmail}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D1C3B5] bg-white px-3.5 py-1.5 font-medium text-[#314F6A] hover:border-[#7E655D]"
              >
                <Mail className="h-3.5 w-3.5" />
                {settings.supportEmail}
              </a>
            )}
            {settings.supportPhone && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D1C3B5] bg-white px-3.5 py-1.5">
                <Phone className="h-3.5 w-3.5 text-[#7E655D]" />
                {settings.supportPhone}
              </span>
            )}
            {settings.supportHours && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D1C3B5] bg-white px-3.5 py-1.5">
                <Clock className="h-3.5 w-3.5 text-[#7E655D]" />
                {settings.supportHours}
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Guide Reader Dialog */}
      <Dialog open={Boolean(activeGuide)} onOpenChange={(o) => !o && setActiveGuide(null)}>
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>{activeGuide?.title}</DialogTitle>
            <DialogDescription>{activeGuide?.category}</DialogDescription>
          </DialogHeader>
          {activeGuide && (
            <DialogBody className="space-y-4">
              {activeGuide.image?.url && (
                <img
                  src={activeGuide.image.url}
                  alt={activeGuide.title}
                  referrerPolicy="no-referrer"
                  className="max-h-64 w-full rounded-xl border border-[#D1C3B5] object-cover"
                />
              )}
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#302A27]">
                {activeGuide.content}
              </div>
              {activeGuide.attachment && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPreviewFile(activeGuide.attachment!)}
                >
                  <FileText className="h-3.5 w-3.5" />
                  View Attachment ({activeGuide.attachment.name})
                </Button>
              )}
            </DialogBody>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setActiveGuide(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PdfPreviewDialog file={previewFile} onClose={() => setPreviewFile(null)} />
    </PageWrapper>
  );
}
