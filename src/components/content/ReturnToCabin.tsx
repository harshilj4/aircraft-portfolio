"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { readCabinCheckpoint } from "@/lib/cabinSession";

export default function ReturnToCabin({ className = "btn" }: { className?: string }) {
  const [canReturn, setCanReturn] = useState(false);
  useEffect(() => { setCanReturn(Boolean(readCabinCheckpoint())); }, []);
  return canReturn ? <Link href="/" className={className} prefetch={false}>Resume cabin</Link> : null;
}
