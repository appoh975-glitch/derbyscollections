"use client";

import React from "react";
import Image from "next/image";
import { motion } from "framer-motion";

export function BrandLoader({
  label = "Loading",
  dark = false,
  fullScreen = true,
}: {
  label?: string;
  dark?: boolean;
  fullScreen?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center px-6 ${
        fullScreen ? "min-h-[70vh] w-full" : "py-16 w-full"
      } ${dark ? "bg-[#111612] text-white" : "bg-white text-[#111612]"}`}
    >
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-col items-center gap-5"
      >
        <div className="relative w-36 sm:w-44 h-24 sm:h-28">
          <Image
            src={
              dark
                ? "/images/brand/derbys-logo-white.png"
                : "/images/brand/derbys-logo.png"
            }
            alt="Derby's Collection"
            fill
            priority
            sizes="180px"
            className="object-contain"
          />
        </div>

        {/* Crisp Architectural Progress Rail */}
        <div
          className={`w-44 h-[2px] overflow-hidden relative ${
            dark ? "bg-white/15" : "bg-[#E5ECE0]"
          }`}
        >
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={{
              repeat: Infinity,
              duration: 1.15,
              ease: [0.4, 0, 0.2, 1],
            }}
            className="absolute inset-y-0 left-0 w-1/2 bg-[#B8E639]"
          />
        </div>

        <p
          className={`text-[10px] tracking-[0.26em] uppercase font-semibold ${
            dark ? "text-white/65" : "text-[#5A655C]"
          }`}
        >
          {label}
        </p>
      </motion.div>
    </div>
  );
}
