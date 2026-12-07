// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import TextField from '@mui/material/TextField';
import Autocomplete from '@mui/material/Autocomplete';
import {createTheme, ThemeProvider} from '@mui/material/styles';
import type {Station} from './app';

/** The deck.gl overlay container also has z-index 1 and comes later in the DOM, so the search bar needs 2. */
const containerStyle: React.CSSProperties = {
  position: 'absolute',
  zIndex: 2,
  bottom: 40,
  left: 20,
  width: '20%',
  minWidth: 300
};

/** Keeps the indigo primary color of Material UI v4. */
const theme = createTheme({palette: {primary: {main: '#3f51b5'}}});

const inputStyle = {
  '& .MuiAutocomplete-inputRoot': {
    backgroundColor: '#fff !important',
    boxShadow: '0 0 8px rgba(0,0,0,0.15)'
  }
};

const MAX_OPTIONS = 30;

function filterOptions(options: Station[], {inputValue}: {inputValue: string}) {
  if (!inputValue) return [];

  const result = [];
  const testExp = new RegExp(inputValue.replace(/[^\-\w]/g, ''), 'i');
  for (const station of options) {
    if (station.callSign.search(testExp) === 0) {
      result.push(station);
    }
    if (result.length >= MAX_OPTIONS) {
      return result;
    }
  }
  for (const station of options) {
    if (station.name.search(testExp) === 0) {
      result.push(station);
    }
    if (result.length >= MAX_OPTIONS) {
      return result;
    }
  }

  return result;
}

function SearchBar(props: {data: Station[]; onChange: (selectedStation: Station) => void}) {
  return (
    props.data && (
      <ThemeProvider theme={theme}>
        <Autocomplete
          id="combo-box-demo"
          options={props.data}
          filterOptions={filterOptions}
          getOptionLabel={option => `(${option.callSign}) ${option.name}`}
          noOptionsText=""
          size="small"
          style={containerStyle}
          sx={inputStyle}
          renderInput={params => <TextField {...params} label="Search..." variant="filled" />}
          onChange={(source, selectedOption) => props.onChange(selectedOption)}
        />
      </ThemeProvider>
    )
  );
}

export default React.memo(SearchBar);
