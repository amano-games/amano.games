import type { ReactNode } from 'react';
import classNames from 'classnames';

import './styles.css';

export type IconLink = {
  label: string;
  href: string;
  icon: ReactNode;
};

type Props = {
  links: IconLink[];
  className?: string;
};

function IconLinks({ links, className }: Props) {
  return (
    <ul className={classNames('c-icon-links', className)}>
      {links.map((link) => {
        return (
          <li key={link.href}>
            <a
              rel="noopener noreferrer"
              target="_blank"
              href={link.href}
              aria-label={link.label}
            >
              {link.icon}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export default IconLinks;
