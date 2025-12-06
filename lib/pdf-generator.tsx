/* eslint-disable jsx-a11y/alt-text */
import React from 'react';
import { Document, Page as PDFPage, Text, Image, StyleSheet, Font } from '@react-pdf/renderer';
import { Book } from '@/types/book';
import { Page } from '@/types/page';
import { Character } from '@/types/character';

// Register fonts (you can add custom fonts here)
Font.register({
  family: 'Poppins',
  src: 'https://fonts.gstatic.com/s/poppins/v20/pxiEyp8kv8JHgFVrJJfecg.woff2',
});

Font.register({
  family: 'Poppins-Bold',
  src: 'https://fonts.gstatic.com/s/poppins/v20/pxiByp8kv8JHgFVrLCz7Z1xlFQ.woff2',
});

const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#ffffff',
    padding: 20,
    fontFamily: 'Poppins',
  },
  coverPage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    padding: 40,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
    color: '#2c3e50',
    fontFamily: 'Poppins-Bold',
  },
  subtitle: {
    fontSize: 18,
    textAlign: 'center',
    color: '#7f8c8d',
    marginBottom: 30,
  },
  author: {
    fontSize: 16,
    textAlign: 'center',
    color: '#34495e',
    marginTop: 20,
  },
  contentPage: {
    flex: 1,
    padding: 20,
  },
  pageImage: {
    width: '100%',
    height: 300,
    marginBottom: 20,
    objectFit: 'cover',
  },
  pageText: {
    fontSize: 14,
    lineHeight: 1.6,
    color: '#2c3e50',
    textAlign: 'left',
    marginBottom: 10,
  },
  pageNumber: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    fontSize: 12,
    color: '#95a5a6',
  },
  dedication: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    backgroundColor: '#f8f9fa',
  },
  dedicationText: {
    fontSize: 16,
    textAlign: 'center',
    color: '#2c3e50',
    fontStyle: 'italic',
  },
});

export class PDFGenerator {
  /**
   * Generate PDF document from book data
   */
  static generateBookPDF(
    book: Book,
    pages: Page[],
    characters: Character[],
    dedication?: string
  ) {
    return (
      <Document>
        {/* Cover Page */}
        <PDFPage size="A4" style={styles.coverPage}>
          <Text style={styles.title}>{book.title}</Text>
          <Text style={styles.subtitle}>A Custom Children&apos;s Story</Text>
          {characters.length > 0 && (
            <Text style={styles.author}>
              Featuring {characters.map(c => c.name).join(', ')}
            </Text>
          )}
        </PDFPage>

        {/* Dedication Page (optional) */}
        {dedication && (
          <PDFPage size="A4" style={styles.dedication}>
            <Text style={styles.dedicationText}>{dedication}</Text>
          </PDFPage>
        )}

        {/* Story Pages */}
        {pages.map((page) => (
          <PDFPage key={page.id} size="A4" style={styles.contentPage}>
            {page.image_url && (
              <Image
                style={styles.pageImage}
                src={page.image_url}
              />
            )}
            <Text style={styles.pageText}>{page.story_text}</Text>
            <Text style={styles.pageNumber}>{page.page_number}</Text>
          </PDFPage>
        ))}
      </Document>
    );
  }

  /**
   * Generate PDF with custom styling
   */
  static generateCustomPDF(
    book: Book,
    pages: Page[],
    characters: Character[],
    options: {
      includeCover?: boolean;
      includeDedication?: boolean;
      dedication?: string;
      pageSize?: 'A4' | 'LETTER';
      fontSize?: number;
      showPageNumbers?: boolean;
    } = {}
  ) {
    const {
      includeCover = true,
      includeDedication = false,
      dedication = '',
      pageSize = 'A4' as const,
      fontSize = 14,
      showPageNumbers = true,
    } = options;

    const customStyles = StyleSheet.create({
      ...styles,
      pageText: {
        ...styles.pageText,
        fontSize,
      },
    });

    return (
      <Document>
        {/* Cover Page */}
        {includeCover && (
          <PDFPage size={pageSize as 'A4' | 'LETTER'} style={styles.coverPage}>
            <Text style={styles.title}>{book.title}</Text>
            <Text style={styles.subtitle}>A Custom Children&apos;s Story</Text>
            {characters.length > 0 && (
              <Text style={styles.author}>
                Featuring {characters.map(c => c.name).join(', ')}
              </Text>
            )}
          </PDFPage>
        )}

        {/* Dedication Page */}
        {includeDedication && dedication && (
          <PDFPage size={pageSize as 'A4' | 'LETTER'} style={styles.dedication}>
            <Text style={styles.dedicationText}>{dedication}</Text>
          </PDFPage>
        )}

        {/* Story Pages */}
        {pages.map((page) => (
          <PDFPage key={page.id} size={pageSize as 'A4' | 'LETTER'} style={styles.contentPage}>
            {page.image_url && (
              <Image
                style={styles.pageImage}
                src={page.image_url}
              />
            )}
            <Text style={customStyles.pageText}>{page.story_text}</Text>
            {showPageNumbers && (
              <Text style={styles.pageNumber}>{page.page_number}</Text>
            )}
          </PDFPage>
        ))}
      </Document>
    );
  }

  /**
   * Generate PDF metadata
   */
  static generatePDFMetadata(book: Book) {
    return {
      title: book.title,
      author: 'Custom Children\'s Book Creator',
      subject: 'Children\'s Story',
      keywords: book.themes.join(', '),
      creator: 'Build-A-Book',
      producer: 'Build-A-Book PDF Generator',
      creationDate: new Date(),
      modificationDate: new Date(),
    };
  }
}
