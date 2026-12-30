'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';


import { motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { signOut } from 'next-auth/react';

import Logo from '@/components/elements/logo';


type NavItem = {
  name: string;
  href: string;
  onClick?: () => void;
  /** 管理者にだけ表示するかどうか */
  isAdminOnly?: boolean;
};


const NAV_ITEMS: NavItem[] = [
  { name: 'ホーム', href: '/admin/control' },
  { name: '活動実績管理', href: '/admin/control/achievements', isAdminOnly: true },
  { name: '投稿管理', href: '/admin/control/posts' },
  { name: 'レビュー', href: '/admin/control/reviews' },
  { name: 'Q&A管理', href: '/admin/control/faq', isAdminOnly: true },
  { name: 'お問い合わせ管理', href: '/admin/control/contact', isAdminOnly: true },
  { name: 'ログアウト', href: '#', onClick: () => signOut({ callbackUrl: '/' }) },
];


/**
 * 管理画面のヘッダー。
 *
 * @param properties - プロパティ
 * @returns ヘッダー
 */
export default function Header({ isAdmin }: { isAdmin: boolean }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navItems = NAV_ITEMS.filter((item) => isAdmin || !item.isAdminOnly);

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
          <nav className="hidden lg:flex space-x-8">
            {navItems.map((item, index) => (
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
            className="lg:hidden text-gray-300 hover:text-white mr-4"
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
          className="lg:hidden bg-gray-800 border-b border-gray-700"
        >
          <div className="container mx-auto px-4 py-4">
            <nav className="flex flex-col space-y-4">
              {navItems.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className="text-gray-300 hover:text-emerald-400 transition-colors duration-200 py-2 font-medium"
                  onClick={item.onClick || (() => setMobileMenuOpen(false))}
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
