import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DeliverySection } from '../DeliverySection';
import { CityOption, WarehouseOption } from '../../types';

vi.mock('../../api/client', () => ({
  searchCities: vi.fn().mockResolvedValue([
    { ref: 'city-kyiv', name: 'Київ', present: 'м. Київ', area: 'Київська' },
  ]),
  fetchWarehouses: vi.fn().mockResolvedValue([
    { ref: 'wh-1', name: 'Відділення №1: вул. Пирогівський шлях, 135', number: '1', type: 'branch' },
  ]),
}));

describe('DeliverySection Component', () => {
  const defaultProps = {
    selectedCity: null as CityOption | null,
    onCitySelect: vi.fn(),
    deliveryType: 'branch' as const,
    onDeliveryTypeChange: vi.fn(),
    selectedWarehouse: null as WarehouseOption | null,
    onWarehouseSelect: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders city search input and delivery type buttons', () => {
    render(<DeliverySection {...defaultProps} />);

    expect(screen.getByPlaceholderText(/Введіть назву міста/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Відділення/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Поштомат/i })).toBeInTheDocument();
    expect(screen.getByText('Київ')).toBeInTheDocument();
    expect(screen.getByText('Львів')).toBeInTheDocument();
  });

  it('switches between branch and postomat delivery types', () => {
    render(<DeliverySection {...defaultProps} />);

    const postomatBtn = screen.getByRole('button', { name: /Поштомат/i });
    fireEvent.click(postomatBtn);
    expect(defaultProps.onDeliveryTypeChange).toHaveBeenCalledWith('postomat');

    const branchBtn = screen.getByRole('button', { name: /Відділення/i });
    fireEvent.click(branchBtn);
    expect(defaultProps.onDeliveryTypeChange).toHaveBeenCalledWith('branch');
  });

  it('searches and selects a city from dropdown', async () => {
    render(<DeliverySection {...defaultProps} />);

    const cityInput = screen.getByPlaceholderText(/Введіть назву міста/i);
    fireEvent.change(cityInput, { target: { value: 'Київ' } });

    await waitFor(() => {
      expect(screen.getByText('м. Київ')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('м. Київ'));
    expect(defaultProps.onCitySelect).toHaveBeenCalledWith({
      ref: 'city-kyiv',
      name: 'Київ',
      present: 'м. Київ',
      area: 'Київська',
    });
  });
});
