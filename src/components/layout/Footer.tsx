import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Facebook, Twitter, Instagram, Linkedin, Mail, Phone } from 'lucide-react';

export function Footer() {
  return (
    <footer className="relative w-full pt-12 pb-10 px-4 sm:px-6 lg:px-8 mt-auto border-t border-border bg-background">

      {/* CTA Banner */}
      <div className="mx-auto w-full max-w-6xl px-4 mb-10">
        <div className="bg-card border border-border rounded-xl p-8 md:p-10 flex flex-col md:flex-row items-center justify-between gap-8 text-card-foreground">
          <div className="space-y-3 max-w-xl">
            <h3 className="font-serif text-3xl md:text-4xl font-semibold tracking-tight text-foreground">Mulai Perjalanan Belajar Anda</h3>
            <p className="text-muted-foreground text-base leading-relaxed">
              Daftar sebagai student atau member untuk mengakses kelas terstruktur, atau telusuri katalog program kami sesuai kebutuhan belajar Anda.
            </p>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto shrink-0">
            <Button size="lg" asChild className="font-medium rounded-md w-full sm:w-auto">
              <Link href="/auth/register">Daftar Sekarang</Link>
            </Button>
            <Button size="lg" variant="outline" className="rounded-md w-full sm:w-auto" asChild>
              <Link href="/programs">Lihat Program</Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Main Footer Body */}
      <div className="mx-auto w-full max-w-7xl py-12 border border-border bg-card rounded-xl px-8 md:px-12 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12 lg:gap-8 mb-16">
          
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-muted border border-border">
                <img src="/logo/arkanin-logo.png" alt="Arkanin" className="h-7 w-7 object-contain" />
              </div>
              <span className="font-serif text-2xl font-semibold tracking-tight text-foreground">Arkanin</span>
            </div>
            <p className="text-muted-foreground text-sm leading-relaxed max-w-sm">
              Platform pembelajaran dan manajemen asesmen tempat pelajar, pengajar, dan pengelola program berkolaborasi secara terstruktur.
            </p>
            <div className="flex items-center gap-2">
              <Link href="#" className="p-2 rounded-md bg-background border border-border hover:bg-muted hover:text-foreground transition-colors text-muted-foreground"><Facebook className="h-4 w-4" /></Link>
              <Link href="#" className="p-2 rounded-md bg-background border border-border hover:bg-muted hover:text-foreground transition-colors text-muted-foreground"><Instagram className="h-4 w-4" /></Link>
              <Link href="#" className="p-2 rounded-md bg-background border border-border hover:bg-muted hover:text-foreground transition-colors text-muted-foreground"><Twitter className="h-4 w-4" /></Link>
              <Link href="#" className="p-2 rounded-md bg-background border border-border hover:bg-muted hover:text-foreground transition-colors text-muted-foreground"><Linkedin className="h-4 w-4" /></Link>
            </div>
          </div>

          {/* Links */}
          <div className="space-y-6">
            <h4 className="font-semibold text-foreground text-lg">Perusahaan</h4>
            <ul className="space-y-4 text-sm text-muted-foreground">
              <li><Link href="/" className="hover:text-primary transition-colors font-medium">Beranda</Link></li>
              <li><Link href="/programs" className="hover:text-primary transition-colors font-medium">Katalog Program</Link></li>
              <li><Link href="/workspace" className="hover:text-primary transition-colors font-medium">Workspace</Link></li>
              <li><Link href="/profile" className="hover:text-primary transition-colors font-medium">Profil</Link></li>
            </ul>
          </div>

          <div className="space-y-6">
            <h4 className="font-semibold text-foreground text-lg">Program Kami</h4>
            <ul className="space-y-4 text-sm text-muted-foreground">
              <li><Link href="/programs" className="hover:text-primary transition-colors font-medium">Semua Program</Link></li>
              <li><Link href="/exams" className="hover:text-primary transition-colors font-medium">Ujian & Tryout</Link></li>
              <li><Link href="/orders" className="hover:text-primary transition-colors font-medium">Riwayat Order</Link></li>
              <li><Link href="/settings" className="hover:text-primary transition-colors font-medium">Pengaturan</Link></li>
            </ul>
          </div>

          <div className="space-y-6">
            <h4 className="font-semibold text-foreground text-lg">Hubungi Kami</h4>
            <ul className="space-y-5 text-sm text-muted-foreground">
              <li className="flex items-start gap-3 group cursor-pointer">
                <div className="p-2 rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                  <Phone className="h-4 w-4" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-foreground/60 uppercase tracking-wider">Telepon</span>
                  <span className="font-medium mt-0.5">+62 123 4567 890</span>
                </div>
              </li>
              <li className="flex items-start gap-3 group cursor-pointer">
                <div className="p-2 rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                  <Mail className="h-4 w-4" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-foreground/60 uppercase tracking-wider">Email</span>
                  <span className="font-medium mt-0.5">support@arkanin.com</span>
                </div>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 pt-8 border-t border-border/50">
          <p className="text-xs font-medium text-muted-foreground">
            © {new Date().getFullYear()} Arkanin. Hak cipta dilindungi.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-muted-foreground">
            <Link href="/privacy" className="hover:text-primary transition-colors">Kebijakan Privasi</Link>
            <Link href="/terms" className="hover:text-primary transition-colors">Syarat Penggunaan</Link>
            <Link href="/legal" className="hover:text-primary transition-colors">Legalitas</Link>
            <Link href="/sitemap" className="hover:text-primary transition-colors">Peta Situs</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
