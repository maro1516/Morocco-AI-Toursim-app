import React from 'react';

interface StructuredDataProps {
  type: 'TravelAgency' | 'TouristAttraction' | 'LocalBusiness' | 'FAQPage';
  data: any;
}

export const StructuredData: React.FC<StructuredDataProps> = ({ type, data }) => {
  const baseSchema = {
    "@context": "https://schema.org",
    "@type": type,
    ...data
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(baseSchema) }}
    />
  );
};
