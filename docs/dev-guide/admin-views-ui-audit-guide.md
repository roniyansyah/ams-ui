# Developer Guide: Admin Views UI & Form Design Standards

Dokumen panduan pengembang ini merangkum standardisasi antarmuka (UI), audit kontras warna (WCAG AA 4.5:1), kepatuhan palet dinamis, implementasi gaya **Minimalist Editorial UI** (Warm Monochrome & Flat Surfaces), dan responsivitas mobile pada seluruh form dan view admin di `apps/web/src/components/admin/views`.

---

## 1. Prinsip Utama Desain

Sesuai dengan ketentuan arsitektur AMS ([standard-code.md](file:///d:/Project/Arkanin_v1/.agent/rules/standard-code.md)) dan standar UI/UX (`minimalist-ui` & `ui-ux-pro-max`):

1. **Gaya Minimalist Editorial & Flat Surface**:
   - Seluruh kontainer, dialog modal, sidebar, dan kartu menggunakan permukaan datar solid (`bg-card`, `bg-background`, `bg-popover`) dengan border struktural `1px solid` (`border-border`).
   - Dilarang menggunakan `backdrop-blur-*`, latar transparan (*translucent*), gradien dekoratif, atau shadow berat (`shadow-md`, `shadow-lg`, `shadow-xl`, `shadow-2xl`).
2. **Tipografi Editorial & Hierarki Jelas**:
   - **Body & UI**: `Geist Sans` (`font-sans`).
   - **Editorial Display / Judul Utama**: `Newsreader` (`font-serif`) dengan tracking rapat (`tracking-tight`).
   - **Monospace / Kode / Token / Metrik Numerik**: `Geist Mono` (`font-mono`).
3. **Kepatuhan Palet Warna Dinamis & Theme Toggle**:
   - Default utama menggunakan **Warm Monochrome** (`#FBFBFA` canvas, `#FFFFFF` card, `#EAEAEA` border, `#111111` charcoal primary) pada Light Mode, serta `#111113` canvas / `#18181B` card / `#27272A` border pada Dark Mode.
   - Selalu gunakan token semantik (`bg-primary`, `text-primary-foreground`, `bg-card`, `border-border`) agar tema tetap beradaptasi dengan *Appearance & Theme* (`ColorPalette`).
4. **Audit Kontras Warna (WCAG AA 4.5:1) & Spot Pastels**:
   - Pola lencana (*badge*) wajib memakai warna pastel lembut (*muted spot pastels*) dengan kontras tinggi di Light Mode & Dark Mode:
     - **Sukses / Aktif**: `bg-[#EDF3EC] text-[#346538] border-[#D5E5D3] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60`
     - **Peringatan / Pending**: `bg-[#FBF3DB] text-[#956400] border-[#F0E1B4] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60`
     - **Info / Sedang Berjalan**: `bg-[#E1F3FE] text-[#1F6C9F] border-[#C5E4FA] dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60`
     - **Destruktif / Ditolak**: `bg-[#FDEBEC] text-[#9F2F2D] border-[#F8D0D3] dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60`
5. **Responsivitas Mobile & Target Sentuh (Touch Targets)**:
   - Target sentuh interaktif (tombol, input, dropdown) memiliki tinggi minimum `40–44px` (`min-h-11 sm:min-h-10`).
   - Grid input formulir fleksibel (`grid-cols-1 sm:grid-cols-2`) dan tombol aksi dialog tersusun responsif (`flex-col-reverse sm:flex-row`).

---

## 2. Token & Kelas Standar

### Kontainer Modal Dialog
```tsx
<DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto border border-border bg-card rounded-xl">
  ...
</DialogContent>
```

### Kartu Flat Surface
```tsx
<Card className="border border-border bg-card rounded-xl">
  <CardHeader>
    <CardTitle className="text-foreground">Judul Kartu</CardTitle>
    <CardDescription className="text-muted-foreground">Deskripsi penjelas</CardDescription>
  </CardHeader>
  <CardContent>
    ...
  </CardContent>
</Card>
```
*(Catatan: Komponen `GlassCard` pada `ui/glass-card.tsx` tetap dipertahankan sebagai alias kompatibilitas ke permukaan flat minimalist tanpa blur maupun shadow berat.)*

### Input & Textarea
```tsx
<Input
  className="min-h-11 sm:min-h-10 rounded-md border border-input bg-card text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring"
/>
```

### Tombol Aksi Utama & Sekunder
```tsx
{/* Tombol Utama */}
<Button className="min-h-11 sm:min-h-10 rounded-md bg-primary hover:bg-primary/85 text-primary-foreground">
  Simpan
</Button>

{/* Tombol Sekunder / Batal */}
<Button variant="outline" className="min-h-11 sm:min-h-10 rounded-md border-border bg-card hover:bg-muted">
  Batal
</Button>
```

---

## 3. Inventaris Komponen yang Telah Diaudit

Seluruh form, view admin, layout navigasi, serta komponen fitur (`auth`, `dashboard`, `profile`, `shared`, `workspace`, `ui`) pada `apps/web/src/components` telah diaudit dan dimigrasikan ke standar **Minimalist Editorial UI**:

1. **MediaLibrary** (`form.tsx`, `view.tsx`)
2. **Users** (`form.tsx`, `view.tsx`)
3. **RolesPermissions** (`form.tsx`, `view.tsx`)
4. **MenuManagement** (`form.tsx`, `view.tsx`)
5. **Mentors** (`form.tsx`, `view.tsx`)
6. **CMSPosts** (`form.tsx`, `view.tsx`)
7. **finance** (`form.tsx`, `view.tsx`, `FinanceTransactions.tsx`, `FinanceInvoices.tsx`, `FinanceReports.tsx`)
8. **Tags** (`view.tsx`)
9. **Components** (`form.tsx`, `view.tsx`)
10. **AssessmentContexts** (`view.tsx`)
11. **AssessmentQuestions** (`view.tsx`)
12. **ComponentAssessments** (`view.tsx`)
13. **FinanceHolds** (`view.tsx`)
14. **Enrollments** (`view.tsx`)
15. **SchedulePhysicalRoom** (`view.tsx`)
16. **ProgramContent** (`ContentForm.tsx`, `GenericContentEditor.tsx`, `MaterialEditor.tsx`, `view.tsx`)
17. **Programs** (`form.tsx`, `view.tsx`, `ProgramBasicsStep.tsx`, `ProgramBatchesStep.tsx`, `ProgramCollectionStep.tsx`, `ProgramComponentsStep.tsx`, `ProgramDeliveryDialog.tsx`, `ProgramMentorAssignments.tsx`, `ProgramReviewStep.tsx`, `ProgramTagsStep.tsx`)
18. **CurriculumBuilder** (`form.tsx`, `view.tsx`)
19. **ColorPalette** (`form.tsx`, `view.tsx`)
20. **Consolidation** (`view.tsx`)
21. **MonitorProctoring** (`view.tsx`)
22. **MonitorSessions** (`view.tsx`)
23. **MonitorAnalysis** (`view.tsx`)
24. **MonitorAssessmentResults** (`view.tsx`)
25. **DatabaseManager** (`view.tsx`)
26. **Dashboard** (`view.tsx`)
27. **Layout Navigation & UI Primitives** (`AdminHeader.tsx`, `AdminSidebar.tsx`, `AdminTabs.tsx`, `TopBar.tsx`, `BottomNavigation.tsx`, `Footer.tsx`, `ui/*`)
28. **Feature Components** (`MediaContentViewer.tsx`, `ComponentContentRenderer.tsx`, `MentorDashboard.tsx`, `profile/*`, `workspace/*`)
