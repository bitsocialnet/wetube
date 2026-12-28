import { channelHue } from '../../lib/channels';
import styles from './comments.module.css';

/** A commenter's avatar: their initial on a color of their own. */
export const CommentAvatar = ({ seed, name, size = 40 }: { seed: string; name: string; size?: number }) => (
  <span className={styles.avatar} style={{ width: size, height: size, fontSize: size * 0.42, background: `hsl(${channelHue(seed || name)} 45% 40%)` }} aria-hidden='true'>
    {name.charAt(0).toUpperCase()}
  </span>
);
