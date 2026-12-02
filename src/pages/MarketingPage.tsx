import React, { useEffect, useState } from 'react';
import { Plus, Copy, Star, CopyPlus, Trash2, Edit2, Info } from 'lucide-react';
import {
  Caption, ContentIdea, ContentPlanner, ContentTemplate, Region, SocialAccount, SocialAnalytics,
} from '../types/database';
import { createDocument, deleteDocument, listCollection, updateDocument } from '../services/firestoreCrud';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusLabel } from '../components/ui/StatusLabel';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatDate, todayISO } from '../lib/formatters';

const CAPTION_CATS = [
  'Promosi layanan', 'Informasi layanan', 'Edukasi', 'Branding', 'Rekrutmen',
  'Testimoni', 'Pengumuman', 'Informasi regional', 'Interaksi audiens', 'Hari besar',
];
const TEMPLATE_CATS = [
  'Threads', 'Instagram', 'Facebook', 'Promosi', 'Pengumuman',
  'Rekrutmen', 'Informasi layanan', 'Balasan admin',
];
const PLATFORMS: Array<'Instagram' | 'Threads' | 'Facebook' | 'TikTok'> = ['Instagram', 'Threads', 'Facebook', 'TikTok'];

export const MarketingPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'accounts' | 'captions' | 'ideas' | 'planner' | 'templates' | 'analytics'>('accounts');
  const [regions, setRegions] = useState<Region[]>([]);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [ideas, setIdeas] = useState<ContentIdea[]>([]);
  const [planner, setPlanner] = useState<ContentPlanner[]>([]);
  const [templates, setTemplates] = useState<ContentTemplate[]>([]);
  const [analytics, setAnalytics] = useState<SocialAnalytics[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');

  // Modal states
  const [modalType, setModalType] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [accForm, setAccForm] = useState({ account_name: '', username: '', profile_url: '', email: '', region_id: '', platform: 'Instagram' as any, status: 'aktif' as any, notes: '' });
  const [capForm, setCapForm] = useState({ title: '', content: '', category: CAPTION_CATS[0], is_favorite: false, history: [] as any[] });
  const [ideaForm, setIdeaForm] = useState({ title: '', description: '', visual_concept: '', platform: 'Instagram', target_audience: '', region_id: '', reference_url: '', status: 'ide' as any });
  const [planForm, setPlanForm] = useState({ publish_date: todayISO(), platform: 'Instagram', region_id: '', title: '', caption_text: '', pic_name: '', status: 'terjadwal' as any });
  const [tplForm, setTplForm] = useState({ name: '', category: TEMPLATE_CATS[0], body: '' });
  const [anaForm, setAnaForm] = useState({ social_account_id: '', recorded_date: todayISO(), followers_count: 0, followers_growth: 0, posts_count: 0, engagement_rate: 0, top_content_note: '', data_source: 'input_manual' as const });

  const loadData = async () => {
    const [r, a, c, i, p, t, an] = await Promise.all([
      listCollection<Region>('regions', 'name', false),
      listCollection<SocialAccount>('social_accounts'),
      listCollection<Caption>('captions'),
      listCollection<ContentIdea>('content_ideas'),
      listCollection<ContentPlanner>('content_planner'),
      listCollection<ContentTemplate>('content_templates'),
      listCollection<SocialAnalytics>('social_analytics'),
    ]);
    setRegions(r);
    setAccounts(a);
    setCaptions(c);
    setIdeas(i);
    setPlanner(p);
    setTemplates(t);
    setAnalytics(an);
  };

  useEffect(() => {
    loadData();
  }, []);

  const regionMap = new Map(regions.map((r) => [r.id, r.name]));
  const accountMap = new Map(accounts.map((a) => [a.id, `${a.account_name} (${a.platform})`]));

  const copyText = (txt: string, label = 'Teks') => {
    navigator.clipboard.writeText(txt);
    showToast(`${label} disalin ke clipboard.`, 'success');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modalType === 'account') {
      if (editId) await updateDocument('social_accounts', editId, accForm);
      else await createDocument('social_accounts', accForm);
    } else if (modalType === 'caption') {
      const nextHistory = editId
        ? [...(capForm.history || []), { edited_at: new Date().toISOString(), summary: `Diperbarui oleh ${user?.full_name || 'Admin'}` }].slice(-20)
        : [{ edited_at: new Date().toISOString(), summary: `Dibuat oleh ${user?.full_name || 'Admin'}` }];
      if (editId) await updateDocument('captions', editId, { ...capForm, history: nextHistory });
      else await createDocument('captions', { ...capForm, history: nextHistory, created_by: user?.uid || '' });
    } else if (modalType === 'idea') {
      if (editId) await updateDocument('content_ideas', editId, ideaForm);
      else await createDocument('content_ideas', ideaForm);
    } else if (modalType === 'planner') {
      if (editId) await updateDocument('content_planner', editId, planForm);
      else await createDocument('content_planner', planForm);
    } else if (modalType === 'template') {
      if (editId) await updateDocument('content_templates', editId, tplForm);
      else await createDocument('content_templates', tplForm);
    } else if (modalType === 'analytics') {
      await createDocument('social_analytics', {
        ...anaForm,
        followers_count: Number(anaForm.followers_count || 0),
        followers_growth: Number(anaForm.followers_growth || 0),
        posts_count: Number(anaForm.posts_count || 0),
        engagement_rate: Number(anaForm.engagement_rate || 0),
      });
    }
    showToast('Data marketing tersimpan.', 'success');
    setModalType(null);
    setEditId(null);
    loadData();
  };

  const remove = async (col: string, id: string) => {
    await deleteDocument(col, id);
    showToast('Item dihapus.', 'info');
    loadData();
  };

  const q = search.toLowerCase();

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Media Sosial &amp; Marketing</h1>
          <p className="text-xs text-dc-text-muted">Kelola akun regional, bank caption, ide konten, content planner, template, dan analitik.</p>
        </div>
        <Button
          size="sm"
          icon={<Plus className="w-3.5 h-3.5" />}
          onClick={() => {
            setEditId(null);
            setModalType(
              tab === 'accounts' ? 'account' : tab === 'captions' ? 'caption' : tab === 'ideas' ? 'idea' : tab === 'planner' ? 'planner' : tab === 'templates' ? 'template' : 'analytics'
            );
          }}
        >
          Tambah Data
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-dc-border rounded-xl">
        {[
          { id: 'accounts', label: 'Akun Media Sosial' },
          { id: 'captions', label: 'Bank Caption' },
          { id: 'ideas', label: 'Bank Ide Konten' },
          { id: 'planner', label: 'Content Planner' },
          { id: 'templates', label: 'Template Konten' },
          { id: 'analytics', label: 'Analitik Sosmed' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => { setTab(t.id as any); setSearch(''); setCatFilter(''); }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-dc-pink-light text-[#a84673]' : 'text-dc-text-muted hover:text-dc-text'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filter bar */}
      <div className="bg-white border border-dc-border rounded-xl p-3 flex flex-wrap gap-2.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari judul, isi, username, atau kata kunci..."
          className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-dc-border rounded-lg focus:outline-none focus:border-dc-pink-strong"
        />
        {tab === 'captions' && (
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5">
            <option value="">Semua Kategori Caption</option>
            {CAPTION_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
      </div>

      {/* 1. Akun Media Sosial */}
      {tab === 'accounts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {!accounts.length ? (
            <div className="col-span-full"><EmptyState title="Belum ada akun media sosial" description="Tambahkan akun Instagram, Threads, Facebook, atau TikTok untuk wilayah Solo–Jogja." /></div>
          ) : (
            accounts.filter((a) => !q || a.account_name.toLowerCase().includes(q) || a.username.toLowerCase().includes(q)).map((a) => (
              <div key={a.id} className="bg-white border border-dc-border rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-dc-blue-strong">{a.platform}</span>
                  <StatusLabel label={a.status} tone={a.status === 'aktif' ? 'success' : 'neutral'} />
                </div>
                <div className="text-sm font-semibold text-dc-text">{a.account_name}</div>
                <div className="text-xs text-dc-text-muted font-mono">@{a.username} · {regionMap.get(a.region_id || '') || 'Pusat'}</div>
                <div className="flex justify-end gap-1 pt-2 border-t border-dc-border">
                  <Button size="sm" variant="ghost" icon={<Edit2 className="w-3.5 h-3.5" />} onClick={() => { setEditId(a.id); setAccForm({ ...a, profile_url: a.profile_url || '', email: a.email || '', region_id: a.region_id || '', notes: a.notes || '' }); setModalType('account'); }}>Edit</Button>
                  <Button size="sm" variant="ghost" icon={<Trash2 className="w-3.5 h-3.5 text-dc-danger" />} onClick={() => remove('social_accounts', a.id)}>Hapus</Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. Bank Caption */}
      {tab === 'captions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {!captions.length ? (
            <div className="col-span-full"><EmptyState title="Bank Caption kosong" description="Simpan caption promosi, edukasi, dan informasi layanan untuk digunakan ulang." /></div>
          ) : (
            captions
              .filter((c) => (!q || c.title.toLowerCase().includes(q) || c.content.toLowerCase().includes(q)) && (!catFilter || c.category === catFilter))
              .map((c) => (
                <div key={c.id} className="bg-white border border-dc-border rounded-xl p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-dc-text">{c.title}</h3>
                      <div className="text-xs text-dc-text-muted">{c.category}</div>
                    </div>
                    <button
                      onClick={async () => { await updateDocument('captions', c.id, { is_favorite: !c.is_favorite }); loadData(); }}
                      className={`p-1.5 rounded-lg ${c.is_favorite ? 'text-dc-warning' : 'text-dc-text-muted hover:bg-dc-surface'}`}
                      title="Favorit"
                    >
                      <Star className="w-4 h-4" fill={c.is_favorite ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <p className="text-xs text-dc-text whitespace-pre-wrap bg-dc-surface p-3 rounded-lg border border-dc-border max-h-36 overflow-y-auto">
                    {c.content}
                  </p>
                  <div className="flex flex-wrap justify-between items-center gap-2 pt-1">
                    <span className="text-[11px] text-dc-text-muted">{c.history?.length || 1} versi tersimpan</span>
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" icon={<Copy className="w-3.5 h-3.5" />} onClick={() => copyText(c.content, 'Caption')}>Salin</Button>
                      <Button size="sm" variant="ghost" icon={<CopyPlus className="w-3.5 h-3.5" />} onClick={async () => { await createDocument('captions', { title: `${c.title} (Salinan)`, content: c.content, category: c.category, is_favorite: false, history: [] }); loadData(); showToast('Caption diduplikasi.', 'success'); }}>Duplikat</Button>
                      <Button size="sm" variant="ghost" icon={<Edit2 className="w-3.5 h-3.5" />} onClick={() => { setEditId(c.id); setCapForm({ title: c.title, content: c.content, category: c.category, is_favorite: Boolean(c.is_favorite), history: c.history || [] }); setModalType('caption'); }}>Edit</Button>
                      <Button size="sm" variant="ghost" icon={<Trash2 className="w-3.5 h-3.5 text-dc-danger" />} onClick={() => remove('captions', c.id)}>Hapus</Button>
                    </div>
                  </div>
                </div>
              ))
          )}
        </div>
      )}

      {/* 3. Bank Ide Konten */}
      {tab === 'ideas' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {!ideas.length ? (
            <div className="col-span-full"><EmptyState title="Belum ada ide konten" description="Kumpulkan ide visual, konsep konten, dan referensi platform di sini." /></div>
          ) : (
            ideas.filter((i) => !q || i.title.toLowerCase().includes(q)).map((i) => (
              <div key={i.id} className="bg-white border border-dc-border rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-dc-blue-strong">{i.platform}</span>
                  <span className="text-dc-text-muted capitalize">{i.status}</span>
                </div>
                <div className="text-sm font-semibold text-dc-text">{i.title}</div>
                <p className="text-xs text-dc-text-muted line-clamp-3">{i.description || '-'}</p>
                <div className="text-[11px] text-dc-text-muted">Wilayah: {regionMap.get(i.region_id || '') || 'Semua'}</div>
                <div className="flex justify-end gap-1 pt-2 border-t border-dc-border">
                  <Button size="sm" variant="ghost" onClick={() => { setEditId(i.id); setIdeaForm({ ...i, description: i.description || '', visual_concept: i.visual_concept || '', target_audience: i.target_audience || '', region_id: i.region_id || '', reference_url: i.reference_url || '' }); setModalType('idea'); }}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => remove('content_ideas', i.id)}>Hapus</Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 4. Content Planner */}
      {tab === 'planner' && (
        <div className="bg-white border border-dc-border rounded-xl divide-y divide-dc-border">
          {!planner.length ? (
            <div className="p-8"><EmptyState title="Content Planner kosong" description="Jadwalkan tanggal publikasi konten di berbagai platform dan wilayah." /></div>
          ) : (
            planner.filter((p) => !q || p.title.toLowerCase().includes(q)).map((p) => (
              <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-dc-text">{p.title}</div>
                  <div className="text-xs text-dc-text-muted">{formatDate(p.publish_date)} · {p.platform} · {regionMap.get(p.region_id || '') || 'Pusat'} · PIC: {p.pic_name || '-'}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusLabel label={p.status} tone={p.status === 'dipublikasikan' ? 'success' : p.status === 'terjadwal' ? 'blue' : 'warning'} />
                  <Button size="sm" variant="ghost" onClick={() => { setEditId(p.id); setPlanForm({ ...p, region_id: p.region_id || '', caption_text: p.caption_text || '', pic_name: p.pic_name || '' }); setModalType('planner'); }}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => remove('content_planner', p.id)}>Hapus</Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 5. Template Konten */}
      {tab === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {!templates.length ? (
            <div className="col-span-full"><EmptyState title="Belum ada template konten" description="Buat template Threads, Instagram, balasan admin, atau pengumuman." /></div>
          ) : (
            templates.filter((t) => !q || t.name.toLowerCase().includes(q)).map((t) => (
              <div key={t.id} className="bg-white border border-dc-border rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-dc-text">{t.name}</h3>
                  <span className="text-xs text-dc-text-muted">{t.category}</span>
                </div>
                <pre className="text-xs font-sans whitespace-pre-wrap bg-dc-surface p-3 rounded-lg border border-dc-border">{t.body}</pre>
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="outline" icon={<Copy className="w-3.5 h-3.5" />} onClick={() => copyText(t.body, 'Template')}>Salin</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setEditId(t.id); setTplForm({ name: t.name, category: t.category, body: t.body }); setModalType('template'); }}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => remove('content_templates', t.id)}>Hapus</Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 6. Analitik Media Sosial */}
      {tab === 'analytics' && (
        <div className="space-y-3">
          <div className="bg-dc-blue-light/60 border border-[#c4e1f9] rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs text-dc-text">
            <Info className="w-4 h-4 text-dc-blue-strong shrink-0" />
            <span>Integrasi API otomatis Instagram/TikTok/Facebook/Threads belum dihubungkan. Seluruh metrik di bawah dicatat melalui <strong>Input Manual</strong>.</span>
          </div>
          <div className="bg-white border border-dc-border rounded-xl divide-y divide-dc-border">
            {!analytics.length ? (
              <div className="p-8"><EmptyState title="Belum ada data analitik media sosial" description="Catat pertumbuhan followers dan engagement secara manual dari setiap akun regional." /></div>
            ) : (
              analytics.map((an) => (
                <div key={an.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-dc-text">{accountMap.get(an.social_account_id) || 'Akun'}</div>
                    <div className="text-dc-text-muted">{formatDate(an.recorded_date)} · Sumber: {an.data_source === 'input_manual' ? 'Input Manual' : 'API Resmi'}</div>
                  </div>
                  <div className="flex items-center gap-4 tabular-nums font-mono">
                    <span>Followers: <strong>{an.followers_count}</strong> ({an.followers_growth && an.followers_growth >= 0 ? '+' : ''}{an.followers_growth || 0})</span>
                    <span>Post: {an.posts_count || 0}</span>
                    <span>ER: {an.engagement_rate || 0}%</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      <Modal open={Boolean(modalType)} onClose={() => setModalType(null)} title="Kelola Data Marketing">
        <form onSubmit={handleSave} className="space-y-3">
          {modalType === 'account' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required placeholder="Nama Akun (misal: Dampingcare Solo)" value={accForm.account_name} onChange={(e) => setAccForm({ ...accForm, account_name: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
              <input required placeholder="Username" value={accForm.username} onChange={(e) => setAccForm({ ...accForm, username: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
              <select value={accForm.platform} onChange={(e) => setAccForm({ ...accForm, platform: e.target.value as any })} className="text-sm border border-dc-border rounded-lg px-3 py-2">
                {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <select value={accForm.region_id} onChange={(e) => setAccForm({ ...accForm, region_id: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2">
                <option value="">Pusat</option>
                {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
              <input placeholder="URL Profil" value={accForm.profile_url} onChange={(e) => setAccForm({ ...accForm, profile_url: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
              <input placeholder="Email Terkait" value={accForm.email} onChange={(e) => setAccForm({ ...accForm, email: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
          )}

          {modalType === 'caption' && (
            <>
              <input required placeholder="Judul Caption" value={capForm.title} onChange={(e) => setCapForm({ ...capForm, title: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
              <select value={capForm.category} onChange={(e) => setCapForm({ ...capForm, category: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                {CAPTION_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <textarea required rows={5} placeholder="Isi caption lengkap..." value={capForm.content} onChange={(e) => setCapForm({ ...capForm, content: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </>
          )}

          {modalType === 'idea' && (
            <>
              <input required placeholder="Judul Ide Konten" value={ideaForm.title} onChange={(e) => setIdeaForm({ ...ideaForm, title: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
              <div className="grid grid-cols-2 gap-3">
                <select value={ideaForm.platform} onChange={(e) => setIdeaForm({ ...ideaForm, platform: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2">
                  {[...PLATFORMS, 'Semua'].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <select value={ideaForm.status} onChange={(e) => setIdeaForm({ ...ideaForm, status: e.target.value as any })} className="text-sm border border-dc-border rounded-lg px-3 py-2">
                  <option value="ide">Ide</option><option value="proses">Proses</option><option value="siap">Siap</option><option value="terbit">Terbit</option>
                </select>
              </div>
              <textarea rows={3} placeholder="Deskripsi & konsep visual..." value={ideaForm.description} onChange={(e) => setIdeaForm({ ...ideaForm, description: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </>
          )}

          {modalType === 'planner' && (
            <>
              <input required placeholder="Judul Konten" value={planForm.title} onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
              <div className="grid grid-cols-2 gap-3">
                <input required type="date" value={planForm.publish_date} onChange={(e) => setPlanForm({ ...planForm, publish_date: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
                <select value={planForm.platform} onChange={(e) => setPlanForm({ ...planForm, platform: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2">
                  {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <input placeholder="PIC" value={planForm.pic_name} onChange={(e) => setPlanForm({ ...planForm, pic_name: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
                <select value={planForm.status} onChange={(e) => setPlanForm({ ...planForm, status: e.target.value as any })} className="text-sm border border-dc-border rounded-lg px-3 py-2">
                  <option value="konsep">Konsep</option><option value="revisi">Revisi</option><option value="terjadwal">Terjadwal</option><option value="dipublikasikan">Dipublikasikan</option>
                </select>
              </div>
              <textarea rows={3} placeholder="Caption..." value={planForm.caption_text} onChange={(e) => setPlanForm({ ...planForm, caption_text: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </>
          )}

          {modalType === 'template' && (
            <>
              <input required placeholder="Nama Template" value={tplForm.name} onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
              <select value={tplForm.category} onChange={(e) => setTplForm({ ...tplForm, category: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                {TEMPLATE_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <textarea required rows={5} placeholder="Isi template..." value={tplForm.body} onChange={(e) => setTplForm({ ...tplForm, body: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </>
          )}

          {modalType === 'analytics' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select required value={anaForm.social_account_id} onChange={(e) => setAnaForm({ ...anaForm, social_account_id: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2">
                <option value="">Pilih Akun Sosmed...</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.account_name} ({a.platform})</option>)}
              </select>
              <input required type="date" value={anaForm.recorded_date} onChange={(e) => setAnaForm({ ...anaForm, recorded_date: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
              <input required type="number" min={0} placeholder="Jumlah Followers" value={anaForm.followers_count} onChange={(e) => setAnaForm({ ...anaForm, followers_count: Number(e.target.value) })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
              <input type="number" placeholder="Pertumbuhan (+/-)" value={anaForm.followers_growth} onChange={(e) => setAnaForm({ ...anaForm, followers_growth: Number(e.target.value) })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
              <input type="number" min={0} placeholder="Jumlah Postingan" value={anaForm.posts_count} onChange={(e) => setAnaForm({ ...anaForm, posts_count: Number(e.target.value) })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
              <input type="number" min={0} step="0.1" placeholder="Engagement Rate (%)" value={anaForm.engagement_rate} onChange={(e) => setAnaForm({ ...anaForm, engagement_rate: Number(e.target.value) })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalType(null)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
