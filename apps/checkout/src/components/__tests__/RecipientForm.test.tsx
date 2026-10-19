import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RecipientForm } from '../RecipientForm';

describe('RecipientForm Component', () => {
  it('renders input fields with labels and placeholders', () => {
    const handleFullNameChange = vi.fn();
    const handlePhoneChange = vi.fn();

    render(
      <RecipientForm
        fullName=""
        onFullNameChange={handleFullNameChange}
        phone=""
        onPhoneChange={handlePhoneChange}
      />
    );

    expect(screen.getByText('Отримувач посилки')).toBeInTheDocument();
    expect(screen.getByText('Для створення ТТН')).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Прізвище та ім'я одержувача")).toBeInTheDocument();
    expect(screen.getByPlaceholderText('XX XXX XX XX')).toBeInTheDocument();
    expect(screen.getByText('🇺🇦 +380')).toBeInTheDocument();
  });

  it('triggers onFullNameChange when name is entered', () => {
    const handleFullNameChange = vi.fn();
    const handlePhoneChange = vi.fn();

    render(
      <RecipientForm
        fullName=""
        onFullNameChange={handleFullNameChange}
        phone=""
        onPhoneChange={handlePhoneChange}
      />
    );

    const nameInput = screen.getByPlaceholderText("Прізвище та ім'я одержувача");
    fireEvent.change(nameInput, { target: { value: 'Олена Коваль' } });

    expect(handleFullNameChange).toHaveBeenCalledWith('Олена Коваль');
  });

  it('formats phone number by stripping country code and inserting spaces', () => {
    const handleFullNameChange = vi.fn();
    const handlePhoneChange = vi.fn();

    render(
      <RecipientForm
        fullName="Олена Коваль"
        onFullNameChange={handleFullNameChange}
        phone=""
        onPhoneChange={handlePhoneChange}
      />
    );

    const phoneInput = screen.getByPlaceholderText('XX XXX XX XX');

    // Вводимо номер з префіксом 0971234567
    fireEvent.change(phoneInput, { target: { value: '0971234567' } });
    expect(handlePhoneChange).toHaveBeenCalledWith('97 123 45 67');

    // Вводимо номер з префіксом 380971234567
    fireEvent.change(phoneInput, { target: { value: '380971234567' } });
    expect(handlePhoneChange).toHaveBeenCalledWith('97 123 45 67');
  });
});
