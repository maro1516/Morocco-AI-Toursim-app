
import { renderHook, act } from '@testing-library/react';
import { useRoadmap, setRoadmapState } from './useRoadmap';
import { describe, it, expect, beforeEach } from 'vitest';

describe('useRoadmap', () => {
  beforeEach(() => act(() => setRoadmapState([])));


  it('should start with an empty roadmap', () => {
    const { result } = renderHook(() => useRoadmap());
    expect(result.current.roadmap).toEqual([]);
  });

  it('should add a city to the roadmap', () => {
    const { result } = renderHook(() => useRoadmap());
    act(() => {
      result.current.addToRoadmap('mar-01');
    });
    expect(result.current.roadmap).toContain('mar-01');
  });

  it('should not add duplicate cities', () => {
    const { result } = renderHook(() => useRoadmap());
    act(() => {
      result.current.addToRoadmap('mar-01');
      result.current.addToRoadmap('mar-01');
    });
    expect(result.current.roadmap).toHaveLength(1);
  });

  it('should remove a city from the roadmap', () => {
    const { result } = renderHook(() => useRoadmap());
    act(() => {
      result.current.addToRoadmap('mar-01');
      result.current.removeFromRoadmap('mar-01');
    });
    expect(result.current.roadmap).not.toContain('mar-01');
  });

  it('two components share one trip (MSJ-311, MSJ-307: a card add reaches the map route)', () => {
    const card = renderHook(() => useRoadmap());
    const map = renderHook(() => useRoadmap());
    act(() => card.result.current.addToRoadmap('fes'));
    expect(map.result.current.roadmap).toEqual(['fes']);
    act(() => map.result.current.addToRoadmap('marrakech'));
    expect(card.result.current.roadmap).toEqual(['fes', 'marrakech']);
  });

  it('keeps the trip on this device', () => {
    const { result } = renderHook(() => useRoadmap());
    act(() => result.current.addToRoadmap('rabat'));
    expect(JSON.parse(localStorage.getItem('mat_roadmap_v1') ?? '[]')).toEqual(['rabat']);
  });
});
