import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode } from 'lucide-react';

interface FixedStudentQrCardProps {
  studentEntryUrl: string;
  compact?: boolean;
}

export const FixedStudentQrCard: React.FC<FixedStudentQrCardProps> = ({
  studentEntryUrl,
  compact = false,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    if (!studentEntryUrl) {
      setQrDataUrl('');
      return;
    }

    QRCode.toDataURL(studentEntryUrl, {
      width: compact ? 180 : 240,
      margin: 3,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0B2545',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
          setQrError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl('');
          setQrError('無法產生 QR Code，請確認網址格式是否正確。');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [studentEntryUrl, compact]);

  const handleCopy = () => {
    if (!studentEntryUrl) return;
    navigator.clipboard?.writeText(studentEntryUrl).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="flex flex-col items-center text-center space-y-3">
      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7]">
        <QrCode className="w-4 h-4" />
        <span>固定學生入口 QR Code（永久不變）</span>
      </div>

      {qrDataUrl ? (
        <div className="bg-white p-2.5 rounded-2xl border border-slate-200 shadow-xs inline-block">
          <img
            src={qrDataUrl}
            alt="固定學生作答入口 QR Code"
            className={compact ? 'w-36 h-36 block' : 'w-44 h-44 block'}
          />
        </div>
      ) : (
        <div
          className={`${
            compact ? 'w-36 h-36' : 'w-44 h-44'
          } rounded-2xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-500 p-3`}
        >
          {qrError || '產生 QR Code 中...'}
        </div>
      )}

      <div className="w-full space-y-1.5">
        <div className="text-[11px] text-slate-600 leading-relaxed">
          掃描後直接開啟學生作答端，輸入上方 6 位數房間 PIN 碼即可進入房間
        </div>
        {!compact && studentEntryUrl && (
          <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono-tabular text-slate-600 break-all">
            {studentEntryUrl}
          </div>
        )}
      </div>

      {!compact && studentEntryUrl && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? '已複製固定網址' : '複製固定入口網址'}</span>
          </button>
          {qrDataUrl && (
            <a
              href={qrDataUrl}
              download="ocean-guardians-student-qr.png"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#0B2545] text-white rounded-lg hover:bg-[#13315C]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>下載 QR Code</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
};
