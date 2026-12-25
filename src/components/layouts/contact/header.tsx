import Link from 'next/link';

import Logo from '@/components/elements/logo';

import type { JSX } from 'react';


export default function Header(): JSX.Element {
  return (
    <div className="container mx-auto px-4 pb-4 mt-4 md:mt-8 item-center justify-center flex">
      <Link href="/" className="py-6 md:py-8">
        <Logo className="h-auto w-60 md:w-80" />
      </Link>
    </div>
  );
}
