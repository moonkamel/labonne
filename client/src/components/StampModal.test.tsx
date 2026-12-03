import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StampModal } from './StampModal';
import { RarityBadge } from './RarityBadge';
import type { Stamp } from '../lib/types';

const stamp: Stamp = {
  id: '1', number: 46, slug: 'penny-black', name: 'Penny Black 1840', country: 'Grande-Bretagne', year: 1840,
  designer: 'Henry Corbould', printing: 'Taille-douce', tirage: 68_000_000, coteEur: 350, rarity: 'RARE',
  imageUrl: '/x.svg', faceValue: '1 d', color: '#000', history: 'Premier timbre-poste adhésif de l’histoire.',
  source: 'Stanley Gibbons', funFact: 'Près de 68 millions d’exemplaires.', themes: ['Personnages'],
};

describe('StampModal', () => {
  it('affiche la fiche historique, le fun fact et la source', () => {
    render(<StampModal stamp={stamp} onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Penny Black 1840' })).toBeInTheDocument();
    expect(screen.getByText(/Premier timbre-poste adhésif/)).toBeInTheDocument();
    expect(screen.getByText(/Le saviez-vous/)).toBeInTheDocument();
    expect(screen.getByText(/Source : Stanley Gibbons/)).toBeInTheDocument();
  });

  it('bascule sur la fiche technique', async () => {
    render(<StampModal stamp={stamp} onClose={() => {}} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Fiche technique' }));
    expect(screen.getByText('Henry Corbould')).toBeInTheDocument();
    expect(screen.getByText(/68\s000\s000 ex\./)).toBeInTheDocument();
  });

  it('se ferme', async () => {
    const onClose = vi.fn();
    render(<StampModal stamp={stamp} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('RarityBadge', () => {
  it('traduit la rareté', () => {
    render(<RarityBadge rarity="LEGENDARY" />);
    expect(screen.getByText('Légendaire')).toBeInTheDocument();
  });
});
