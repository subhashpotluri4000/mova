import { useState } from 'react'
import { Menu, Search } from 'lucide-react'
import { useUiStore } from '../../store/uiStore'
import ProjectSwitcher from './ProjectSwitcher'
import GlobalSearch from './GlobalSearch'
import NotificationsMenu from './NotificationsMenu'
import UserMenu from './UserMenu'
import ThemeToggle from './ThemeToggle'
import { RoleSwitcher } from './RoleSwitcher'
import Modal from '../ui/Modal'

export default function Topbar() {
  const openDrawer = useUiStore((s) => s.openDrawer)
  const [searchOpen, setSearchOpen] = useState(false)

  return (
    <header className="ap-topbar">
      <button className="ap-icon-btn ap-hide-desktop" onClick={openDrawer} aria-label="Open menu"><Menu size={20} /></button>
      <ProjectSwitcher />
      <div className="ap-hide-mobile flex-grow-1 ms-2" style={{ maxWidth: 400 }}><GlobalSearch /></div>
      <div className="ap-topbar__spacer" />
      <button className="ap-icon-btn d-md-none" onClick={() => setSearchOpen(true)} aria-label="Search"><Search size={19} /></button>
      <div className="d-none d-lg-block"><RoleSwitcher /></div>
      <ThemeToggle />
      <NotificationsMenu />
      <UserMenu />
      <Modal open={searchOpen} onClose={() => setSearchOpen(false)} title="Search">
        <div style={{ minHeight: 220 }}><GlobalSearch /></div>
      </Modal>
    </header>
  )
}
