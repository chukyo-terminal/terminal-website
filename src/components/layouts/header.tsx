// SPDX-FileCopyrightText: 2025 LimeIvy <raimu10311221@yahoo.co.jp>
// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';

import { motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';

import Logo from '@/components/elements/logo';

import type { JSX } from 'react';


/**
 * ナビゲーションの項目。
 */
export type NavigationItem = {
  name: string;
  href: string;
  onClick?: () => void;
};


/**
 * ナビゲーションを横に並べる画面幅ごとのクラス。
 */
const BREAKPOINT_CLASS_NAMES = {
  md: { desktop: 'hidden md:flex', mobile: 'md:hidden' },
  lg: { desktop: 'hidden lg:flex', mobile: 'lg:hidden' },
  xl: { desktop: 'hidden xl:flex', mobile: 'xl:hidden' },
} as const;


/**
 * ナビゲーションを備えたヘッダー。
 *
 * @param properties - プロパティ
 * @returns ヘッダー
 */
export default function Header({ items, breakpoint }: {
  items: readonly NavigationItem[];
  /** ナビゲーションを横に並べる画面幅（これより狭い場合は、メニューにまとめる） */
  breakpoint: keyof typeof BREAKPOINT_CLASS_NAMES;
}): JSX.Element {
  const classNames = BREAKPOINT_CLASS_NAMES[breakpoint];
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled ? 'bg-gray-900/90 backdrop-blur-md shadow-lg' : 'bg-transparent'
      }`}
    >
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16 md:h-20">
          <Link href="/" className="shrink-0">
            <Logo className="h-9 w-auto md:h-12" />
          </Link>

          {/* Desktop Navigation */}
          <nav className={`${classNames.desktop} space-x-8`}>
            {items.map((item, index) => (
              <motion.div
                key={item.name}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Link
                  href={item.href}
                  onClick={item.onClick}
                  className="text-gray-300 hover:text-emerald-400 transition-colors duration-200 font-medium"
                >
                  {item.name}
                </Link>
              </motion.div>
            ))}
          </nav>

          {/* Mobile Menu Button */}
          <button
            className={`${classNames.mobile} text-gray-300 hover:text-white mr-4`}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation */}
      {mobileMenuOpen && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className={`${classNames.mobile} bg-gray-800 border-b border-gray-700`}
        >
          <div className="container mx-auto px-4 py-4">
            <nav className="flex flex-col space-y-4">
              {items.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className="text-gray-300 hover:text-emerald-400 transition-colors duration-200 py-2 font-medium"
                  onClick={item.onClick ?? (() => setMobileMenuOpen(false))}
                >
                  {item.name}
                </Link>
              ))}
            </nav>
          </div>
        </motion.div>
      )}
    </header>
  );
}
