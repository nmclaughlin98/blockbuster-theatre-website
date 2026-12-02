import { Link } from 'react-router-dom';
import styles from './Footer.module.css';

const links = [
    ['Home', '/'],
    ['Now Showing', '/now-showing'],
    ['Coming Soon', '/coming-soon'],
    ['About', '/about'],
];

export function Footer() {
    return (
        <footer className={styles.footer}>
            <nav className={styles.secondaryNav}>
                <ul>{links.map(([label, to]) => <li key={label}><Link to={to}>{label}</Link></li>)}</ul>
            </nav>
            {/*<small>&copy; { new Date().getFullYear() } Blockbuster Theatre</small>*/}
            <small><strong>Disclaimer: This is a demo website - Not for public use</strong></small>
        </footer>
    );
}
