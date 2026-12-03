import classNames from 'classnames';

import IconLinks from 'components/icon-links';
import type { IconLink } from 'components/icon-links';

import { bsky, email, instagram, itch, mastodon } from 'lib/site';
import { parseMastodonHandle } from 'lib/mastodon';

import Itch from 'svg/itch.svg';
import Mail from 'svg/mail.svg';
import Fediverse from 'svg/fediverse.svg';
import Bsky from 'svg/bsky.svg';
import Instagram from 'svg/insta.svg';
import './styles.css';

type SocialItem = IconLink;

type Props = {
  className?: string;
  size?: string;
  filter?: (item: SocialItem) => boolean;
};

function Social({ className, size = 'm', filter = () => true }: Props) {
  const customClassName = classNames('c-social', className, {
    'c-social-l': size === 'l',
  });
  const mastodonData = parseMastodonHandle(mastodon);
  const social: SocialItem[] = [
    {
      label: 'fediverse',
      href: `https://${mastodonData.instance}/@${mastodonData.username}`,
      icon: <Fediverse />,
    },
    {
      label: 'bluesky',
      href: `https://bsky.app/profile/${bsky}`,
      icon: <Bsky />,
    },
    {
      label: 'instagram',
      href: `https://www.instagram.com/${instagram}`,
      icon: <Instagram />,
    },
    {
      label: 'itch.io',
      href: itch,
      icon: <Itch />,
    },
    {
      label: 'email',
      href: `mailto:${email}`,
      icon: <Mail />,
    },
  ];
  return (
    <IconLinks className={customClassName} links={social.filter(filter)} />
  );
}

export default Social;
