import Link from "next/link";
import { ArrowRight, Globe2 } from "lucide-react";
import { PitchArcLogo } from "@/components/brand/PitchArcLogo";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#070B14] text-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center">
      <PitchArcLogo size="lg" />
      <div className="mt-8 glass-panel rounded-3xl p-8 max-w-md w-full">
        <div className="font-mono-num text-5xl font-bold text-[#C8FF00]">404</div>
        <h1 className="font-display font-bold text-xl text-[#F8FAFC] mt-3">
          Route not found on the globe
        </h1>
        <p className="text-xs text-[#94A3B8] mt-2 leading-relaxed">
          The page you are looking for doesn&apos;t exist. Jump back to the 3D Globe or
          search any footballer or club worldwide.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/studio"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#C8FF00] text-[#070B14] font-display font-bold text-xs"
          >
            <Globe2 className="w-4 h-4" />
            Open 3D Studio
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl bg-white/10 text-xs font-medium text-[#F8FAFC] hover:bg-white/15"
          >
            Home <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
