'use client';

import React, { Suspense, useState, use, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertTriangle, CheckCircle, Clock, Info } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { Spinner, PageLoader } from '@/components/ui/loaders';
import { alertActions } from '@/store/useAlertStore';
import { getErrorMessage } from '@/lib/get-error-message';

interface ExamPackage {
  id: number;
  name: string;
  level: string;
  duration_minutes: number;
  randomize: boolean;
  show_result_mode: string;
}

function ExamStartContent({ params }: { params: Promise<{ packageId: string }> }) {
  const { packageId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const programAccessId = Number(searchParams.get('program_access_id'));
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [examPackage, setExamPackage] = useState<ExamPackage | null>(null);

  useEffect(() => {
    const fetchPackage = async () => {
      try {
        if (!Number.isInteger(programAccessId) || programAccessId <= 0) {
          setError('Enrollment ujian tidak valid. Buka kembali ujian melalui Workspace.');
          setIsFetching(false);
          return;
        }
        const res = await apiClient.cbt.getPackage(packageId, programAccessId);
        if (res.success && res.data) {
          setExamPackage(res.data);
        } else {
          setError('Ujian tidak ditemukan.');
        }
      } catch (err: any) {
        console.error('Fetch package error:', err);
        setError('Gagal memuat informasi ujian.');
      } finally {
        setIsFetching(false);
      }
    };
    fetchPackage();
  }, [packageId, programAccessId]);

  const handleStartExam = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.cbt.startExam(parseInt(packageId), programAccessId);
      if (res.success && res.data) {
        const { attempt_id } = res.data;
        alertActions.success(
          'Ujian berhasil dimulai',
          `${examPackage?.name || `Paket ujian #${packageId}`} telah dimulai.`
        );
        router.push(`/exams/session/${attempt_id}`);
      } else {
        const message = res.message || 'Gagal memulai ujian';
        setError(message);
        alertActions.error('Gagal memulai ujian', message);
      }
    } catch (err: any) {
      const message = getErrorMessage(err, 'Terjadi kesalahan saat memulai ujian.');
      setError(message);
      alertActions.error('Gagal memulai ujian', message);
    } finally {
      setIsLoading(false);
    }
  };

  if (isFetching) {
    return <PageLoader message="Memuat detail ujian..." />;
  }

  if (error && !examPackage) {
    return (
      <div className="container max-w-3xl py-12">
         <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
          <Button variant="outline" className="mt-4" onClick={() => router.back()}>
            Kembali
          </Button>
      </div>
    );
  }

  return (
    <div className="container max-w-3xl py-12">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{examPackage?.name || 'Konfirmasi Ujian'}</CardTitle>
          <CardDescription>
            Harap baca petunjuk di bawah ini sebelum memulai ujian.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="bg-muted p-4 rounded-lg space-y-2">
            <h3 className="font-semibold flex items-center">
              <Info className="h-4 w-4 mr-2" /> Detail Ujian
            </h3>
            <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1 ml-1">
              <li>Durasi: {examPackage?.duration_minutes} Menit</li>
              <li>Level: <span className="uppercase">{examPackage?.level}</span></li>
              {/* <li>Jumlah Soal: 100 Soal</li> */}
              <li>Tipe: Pilihan Ganda (MCQ)</li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold">Petunjuk Pengerjaan:</h3>
            <ul className="list-decimal list-inside text-sm text-muted-foreground space-y-2">
              <li>Pastikan koneksi internet Anda stabil.</li>
              <li>Waktu akan berjalan otomatis saat Anda menekan tombol "Mulai Ujian".</li>
              <li>Anda dapat melewati soal dan kembali lagi nanti selama waktu masih tersedia.</li>
              <li>Jawaban akan tersimpan secara otomatis.</li>
              <li>Jika waktu habis, jawaban akan disubmit secara otomatis.</li>
              <li>Dilarang membuka tab lain atau melakukan kecurangan selama ujian berlangsung.</li>
            </ul>
          </div>

          <Alert>
            <Clock className="h-4 w-4" />
            <AlertTitle>Waktu Pengerjaan</AlertTitle>
            <AlertDescription>
              Waktu ujian adalah {examPackage?.duration_minutes} menit. Tidak ada penambahan waktu jika Anda terlambat memulai.
            </AlertDescription>
          </Alert>
        </CardContent>
        <CardFooter className="flex justify-between">
          <Button variant="outline" onClick={() => router.back()}>
            Kembali
          </Button>
          <Button onClick={handleStartExam} disabled={isLoading}>
            {isLoading ? (
              <>
                <Spinner size="sm" variant="white" className="mr-2" /> Memproses...
              </>
            ) : (
              <>
                <CheckCircle className="mr-2 h-4 w-4" /> Mulai Ujian Sekarang
              </>
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

export default function ExamStartPage(props: { params: Promise<{ packageId: string }> }) {
  return <Suspense fallback={<PageLoader message="Memuat detail ujian…" />}><ExamStartContent params={props.params} /></Suspense>;
}
