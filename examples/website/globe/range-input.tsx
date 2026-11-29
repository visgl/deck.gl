// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global requestAnimationFrame, cancelAnimationFrame */
import React, {useEffect, useState} from 'react';
import {createTheme, styled, ThemeProvider} from '@mui/material/styles';
import Slider from '@mui/material/Slider';
import Button from '@mui/material/IconButton';
import PlayIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';

/** Keeps the indigo primary color of Material UI v4. */
const theme = createTheme({palette: {primary: {main: '#3f51b5'}}});

const PositionContainer = styled('div')({
  position: 'absolute',
  zIndex: 1,
  bottom: '40px',
  width: '100%',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center'
});

const SliderInput = styled(Slider)({
  marginLeft: 12,
  width: '40%',
  '& .MuiSlider-valueLabel': {
    whiteSpace: 'nowrap',
    background: 'none',
    color: '#fff'
  }
});

export default function RangeInput({
  min,
  max,
  value,
  animationSpeed,
  onChange,
  formatLabel
}: {
  min: number;
  max: number;
  value: number;
  animationSpeed: number;
  formatLabel: (x: number) => string;
  onChange: (newValue: number) => void;
}) {
  const [isPlaying, setIsPlaying] = useState(false);

  // prettier-ignore
  useEffect(() => {
    let animation;

    if (isPlaying) {
      animation = requestAnimationFrame(() => {
        let nextValue = value + animationSpeed;
        if (nextValue > max) {
          nextValue = min;
        }
        onChange(nextValue);
      });
    }

    return () => animation && cancelAnimationFrame(animation);
  });

  return (
    <ThemeProvider theme={theme}>
      <PositionContainer>
        <Button
          color="primary"
          onClick={() => setIsPlaying(!isPlaying)}
          title={isPlaying ? 'Stop' : 'Animate'}
        >
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </Button>
        <SliderInput
          min={min}
          max={max}
          value={value}
          onChange={(event, newValue) => onChange(newValue as number)}
          valueLabelDisplay="on"
          valueLabelFormat={formatLabel}
        />
      </PositionContainer>
    </ThemeProvider>
  );
}
