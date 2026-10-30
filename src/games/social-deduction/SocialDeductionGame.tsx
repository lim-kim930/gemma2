import { useState } from 'react';
import { ShieldAlert, Users } from 'lucide-react';
import { DoppelgangerBooth } from './DoppelgangerBooth';
import { UndercoverTable } from './UndercoverTable';
import './social-deduction.css';

export function SocialDeductionGame() {
  const [subMode, setSubMode] = useState<'doppelganger' | 'undercover'>('doppelganger');

  return (
    <div className="deduction-shell">
      {/* 顶部二级导航 */}
      <div className="deduction-nav">
        <button
          className={subMode === 'doppelganger' ? 'active' : ''}
          onClick={() => setSubMode('doppelganger')}
        >
          <ShieldAlert size={15} /> 伪人公寓安检员 (That's Not My Neighbor)
        </button>
        <button
          className={subMode === 'undercover' ? 'active' : ''}
          onClick={() => setSubMode('undercover')}
        >
          <Users size={15} /> 5人局单机秒开《谁是卧底》
        </button>
      </div>

      {subMode === 'doppelganger' ? <DoppelgangerBooth /> : <UndercoverTable />}
    </div>
  );
}
