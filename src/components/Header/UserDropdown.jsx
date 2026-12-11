import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { COGNITO_AUTH_STATE_CHANGE_EVENT } from '../../auth/cognitoAuth';
import { HeroButton } from '../HeroButtons/HeroButton';
import { UserAvatar } from '../UserAvatar/UserAvatar';
import { NavAccountIcon } from '../UserAvatar/NavAccountIcon';
import styles from './UserDropdown.module.css';

const CLOSE_ANIMATION_DURATION_MS = 180;

export function UserDropdown({ account, authClient, mobile = false, onMenuOpenChange }) {
    const location = useLocation();
    const navigate = useNavigate();
    const [menuOpen, wiSsetMenuOpen] = useState(false);
    const [menuMounted, setMenuMounted] = useState(false);
    const [menuClosing, setMenuClosing] = useState(false);
    const [signOutError, setSignOutError] = useState('');
    const [signingOut, setSigningOut] = useState(false);
    const menuRef = useRef(null);
    const triggerRef = useRef(null);
    const closeTimerRef = useRef(null);
    const currentTab = new URLSearchParams(location.search).get('tab');
    const isOverviewCurrent = location.pathname === '/account' && (!currentTab || currentTab === 'overview');
    const isBookingsCurrent = location.pathname === '/account' && currentTab === 'bookings';
    const isSettingsCurrent = location.pathname === '/account' && currentTab === 'settings';

    const closeMenu = useCallback(() => {
        setMenuOpen(false);
        onMenuOpenChange?.(false);
        if (!menuMounted) return;

        setMenuClosing(true);
        window.clearTimeout(closeTimerRef.current);
        const prefersReducedMotion = window.matchMedia
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (prefersReducedMotion) {
            setMenuMounted(false);
            setMenuClosing(false);
            return;
        }

        closeTimerRef.current = window.setTimeout(() => {
            setMenuMounted(false);
            setMenuClosing(false);
            closeTimerRef.current = null;
        }, CLOSE_ANIMATION_DURATION_MS);
    }, [menuMounted, onMenuOpenChange]);

    const openMenu = useCallback(() => {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
        setMenuClosing(false);
        setMenuMounted(true);
        setMenuOpen(true);
        onMenuOpenChange?.(true);
    }, [onMenuOpenChange]);

    useEffect(() => {
        if (!menuOpen) return undefined;

        const outsideEventName = mobile ? 'click' : 'pointerdown';
        function handleOutsideInteraction(event) {
            if (!menuRef.current?.contains(event.target)) closeMenu();
        }
        function handleKeyDown(event) {
            if (event.key === 'Escape') {
                closeMenu();
                triggerRef.current?.focus();
            }
        }

        document.addEventListener(outsideEventName, handleOutsideInteraction);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener(outsideEventName, handleOutsideInteraction);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [mobile, menuOpen, closeMenu]);

    useEffect(() => () => {
        window.clearTimeout(closeTimerRef.current);
    }, []);

    async function handleSignOut() {
        if (signingOut) return;
        setSigningOut(true);
        setSignOutError('');
        try {
            await authClient.signOut();
            window.dispatchEvent(new window.CustomEvent(COGNITO_AUTH_STATE_CHANGE_EVENT, {
                detail: { toastMessage: 'Logged out successfully.' },
            }));
            closeMenu();
            navigate('/login', { replace: true });
        } catch (error) {
            console.error('Unable to sign out from the navigation menu.', error);
            setSignOutError('Could not sign out. Please try again.');
        } finally {
            setSigningOut(false);
        }
    }

    return (
        <div className={`${styles.userMenu} ${mobile ? styles.mobile : ''}`} ref={menuRef}>
            <HeroButton
                variant="userMenuTrigger"
                type="button"
                className={[mobile ? styles.mobileTrigger : '', menuOpen ? 'menu-open' : ''].filter(Boolean).join(' ')}
                ref={triggerRef}
                aria-label={`Open account menu for ${account.displayName || 'signed-in user'}`}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => (menuOpen ? closeMenu() : openMenu())}
            >
                {account.isAuthenticated ? (
                    <>
                        <UserAvatar
                            name={account.displayName}
                            imageUrl={account.imageUrl}
                            size="nav"
                            className={styles.mobileAvatar}
                        />
                        <svg className={`${styles.chevron} ${menuOpen ? styles.rotated : ''}`} viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
                            <path d="m5 7.5 5 5 5-5" />
                        </svg>
                    </>
                ) : (
                    <>
                        <NavAccountIcon className={styles.navIcon} />
                        <svg className={`${styles.chevron} ${menuOpen ? styles.rotated : ''}`} viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
                            <path d="m5 7.5 5 5 5-5" />
                        </svg>
                    </>
                )}
            </HeroButton>
            {menuMounted && (
                <div
                    className={`${styles.dropdown} ${menuClosing ? styles.closing : ''}`}
                    role="menu"
                    aria-hidden={menuClosing}
                    inert={menuClosing}
                >
                    {account.isAuthenticated ? (
                        <>
                            <div className={styles['dropdown-header']}>
                                <strong>{account.displayName || 'Name unavailable'}</strong>
                                <span>{account.email ? account.email.toLowerCase() : 'Email unavailable'}</span>
                            </div>
                            <Link className={`${styles.dropdownLink} ${isOverviewCurrent ? styles.currentPage : ''}`} to="/account" role="menuitem" aria-current={isOverviewCurrent ? 'page' : undefined} onClick={closeMenu}>Overview</Link>
                            <Link className={`${styles.dropdownLink} ${isBookingsCurrent ? styles.currentPage : ''}`} to="/account?tab=bookings" role="menuitem" aria-current={isBookingsCurrent ? 'page' : undefined} onClick={closeMenu}>My Bookings</Link>
                            <Link className={`${styles.dropdownLink} ${isSettingsCurrent ? styles.currentPage : ''}`} to="/account?tab=settings" role="menuitem" aria-current={isSettingsCurrent ? 'page' : undefined} onClick={closeMenu}>Account Settings</Link>
                            {signOutError && <p className={styles.signOutError} role="alert">{signOutError}</p>}
                            <HeroButton
                                variant="userMenuSignOut"
                                type="button"
                                role="menuitem"
                                onClick={handleSignOut}
                                disabled={signingOut}
                            >
                                <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
                                <span className={styles.signOutIcon} aria-hidden="true">logout</span>
                            </HeroButton>
                        </>
                    ) : (
                        <>
                            <Link className={`${styles.signInLink} ${location.pathname === '/login' ? styles.currentPage : ''}`} to="/login" role="menuitem" aria-current={location.pathname === '/login' ? 'page' : undefined} onClick={closeMenu}>
                                <span>Sign In</span>
                            </Link>
                            <Link className={`${styles.signUpLink} ${location.pathname === '/signup' ? styles.currentPage : ''}`} to="/signup" role="menuitem" aria-current={location.pathname === '/signup' ? 'page' : undefined} onClick={closeMenu}>
                                <span>Sign Up</span>
                            </Link>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
