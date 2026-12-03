import classNames from 'classnames';

import Avatar from 'components/avatar';
import Markdown from 'components/markdown';
import IconLinks from 'components/icon-links';
import type { IconLink } from 'components/icon-links';
import type { Manita as ManitaData } from 'types/manita';

import Itch from 'svg/itch.svg';
import Twitter from 'svg/twitter.svg';
import Instagram from 'svg/insta.svg';
import Web from 'svg/web.svg';
import Fediverse from 'svg/fediverse.svg';
import './styles.css';

type Props = ManitaData & {
  className?: string;
  flipped?: boolean;
};

function Manita({
  title,
  subtitle,
  avatar,
  description,
  itchio,
  mastodon = null,
  twitter = null,
  web,
  instagram = null,
  className,
  flipped = false,
}: Props) {
  const customClassName = classNames('c-manita', className, {
    'c-manita-flipped': flipped,
  });

  const links: IconLink[] = [
    {
      label: 'web',
      href: web,
      icon: <Web />,
    },
    {
      label: 'itchio',
      href: itchio,
      icon: <Itch />,
    },
  ];

  if (instagram) {
    links.unshift({
      label: 'Instagram',
      href: `https://instagram.com/${instagram}`,
      icon: <Instagram />,
    });
  }

  if (twitter) {
    links.unshift({
      label: `@${twitter}`,
      href: `https://twitter.com/${twitter}`,
      icon: <Twitter />,
    });
  }

  if (mastodon) {
    links.unshift({
      label: 'Fediverse',
      href: mastodon,
      icon: <Fediverse />,
    });
  }

  return (
    <article className={customClassName}>
      <Avatar
        className="c-manita-media"
        flipped={flipped}
        src={avatar}
        alt={title}
      />
      <div className="c-manita-info">
        <header className="c-manita-header">
          <h2>{title}</h2>
          <h3>{subtitle}</h3>
        </header>
        <Markdown className="c-manita-description">{description}</Markdown>
        <IconLinks className="c-manita-links" links={links} />
      </div>
    </article>
  );
}

export default Manita;
